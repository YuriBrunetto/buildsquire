use std::{
    collections::HashSet,
    fs::{self, File},
    io::{self, Write},
    path::Path,
};

use serde::{Deserialize, Serialize};
use tauri::{Manager, WebviewWindow};

use crate::{MAIN_LABEL, aoe_companion::guide_key, guide_session::BuildOrder};

const LIBRARY_FILE: &str = "saved-builds.json";
const LOCK_FILE: &str = "saved-builds.lock";
const PENDING_FILE: &str = "saved-builds.pending";
const LIBRARY_VERSION: u32 = 1;
const LEGACY_BUNDLE_IDENTIFIER: &str = "com.yuribrunetto.floaty";

#[derive(Serialize, Deserialize)]
struct SavedBuild {
    key: String,
    build: BuildOrder,
}

#[derive(Serialize, Deserialize)]
struct SavedBuilds {
    version: u32,
    builds: Vec<SavedBuild>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SavedBuildSummary {
    key: String,
    title: String,
    step_count: usize,
}

fn validated_key(build: &BuildOrder) -> Option<String> {
    if !build.is_usable() {
        return None;
    }
    build.source_url().and_then(guide_key)
}

impl SavedBuilds {
    fn load(directory: &Path) -> Result<Self, String> {
        let bytes = match fs::read(directory.join(LIBRARY_FILE)) {
            Ok(bytes) => bytes,
            Err(error) if error.kind() == io::ErrorKind::NotFound => {
                return Ok(Self {
                    version: LIBRARY_VERSION,
                    builds: Vec::new(),
                });
            }
            Err(error) => return Err(format!("Could not read saved builds: {error}")),
        };

        Self::decode(&bytes)
    }

    fn decode(bytes: &[u8]) -> Result<Self, String> {
        let saved: Self = serde_json::from_slice(bytes)
            .map_err(|error| format!("Could not read saved builds: {error}"))?;
        if saved.version != LIBRARY_VERSION {
            return Err("This version of BuildSquire cannot read the saved builds file.".into());
        }
        let mut keys = HashSet::with_capacity(saved.builds.len());
        if saved.builds.iter().any(|entry| {
            validated_key(&entry.build).as_deref() != Some(entry.key.as_str())
                || !keys.insert(entry.key.as_str())
        }) {
            return Err("The saved builds file contains invalid guide data.".into());
        }
        Ok(saved)
    }

    fn summaries(&self) -> Vec<SavedBuildSummary> {
        self.builds
            .iter()
            .map(|entry| SavedBuildSummary {
                key: entry.key.clone(),
                title: entry.build.title().to_owned(),
                step_count: entry.build.step_count(),
            })
            .collect()
    }

    fn read(directory: &Path, key: &str) -> Result<BuildOrder, String> {
        Self::load(directory)?
            .builds
            .into_iter()
            .find(|entry| entry.key == key)
            .map(|entry| entry.build)
            .ok_or_else(|| "This build is no longer in the saved library.".into())
    }

    fn upsert(directory: &Path, build: BuildOrder) -> Result<Vec<SavedBuildSummary>, String> {
        let key = validated_key(&build)
            .ok_or("Only a valid imported AoE Companion build can be saved.")?;
        let save_error = |error| format!("Could not save the build locally: {error}");

        let _lock = lock_library(directory).map_err(save_error)?;

        let mut saved = Self::load(directory)?;
        saved.builds.retain(|entry| entry.key != key);
        saved.builds.insert(0, SavedBuild { key, build });
        let bytes = serde_json::to_vec(&saved).map_err(|error| save_error(error.into()))?;
        replace_library(directory, &bytes).map_err(save_error)?;
        Ok(saved.summaries())
    }
}

fn lock_library(directory: &Path) -> io::Result<File> {
    fs::create_dir_all(directory)?;
    // Lock a separate file so replacing the library leaves the lock held.
    let lock = File::options()
        .write(true)
        .create(true)
        .truncate(false)
        .open(directory.join(LOCK_FILE))?;
    lock.lock()?;
    Ok(lock)
}

fn replace_library(directory: &Path, bytes: &[u8]) -> io::Result<()> {
    let pending_path = directory.join(PENDING_FILE);
    // A previous process may have exited before renaming its pending file.
    match fs::remove_file(&pending_path) {
        Ok(()) => {}
        Err(error) if error.kind() == io::ErrorKind::NotFound => {}
        Err(error) => return Err(error),
    }

    let mut pending = File::create_new(&pending_path)?;
    let written = pending.write_all(bytes).and_then(|()| pending.sync_all());
    drop(pending);
    let committed = written.and_then(|()| fs::rename(&pending_path, directory.join(LIBRARY_FILE)));
    if committed.is_err() {
        let _ = fs::remove_file(&pending_path);
    }
    committed
}

fn migrate_saved_builds(directory: &Path, legacy_directory: &Path) -> Result<(), String> {
    let migration_error = |error| format!("Could not migrate saved builds: {error}");
    let destination = directory.join(LIBRARY_FILE);
    if destination.try_exists().map_err(migration_error)? {
        return Ok(());
    }

    let bytes = match fs::read(legacy_directory.join(LIBRARY_FILE)) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(()),
        Err(error) => return Err(migration_error(error)),
    };

    let _lock = lock_library(directory).map_err(migration_error)?;
    if !destination.try_exists().map_err(migration_error)? {
        SavedBuilds::decode(&bytes)?;
        replace_library(directory, &bytes).map_err(migration_error)?;
    }
    Ok(())
}

async fn with_library<T: Send + 'static>(
    webview: WebviewWindow,
    operation: impl FnOnce(&Path) -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    if webview.label() != MAIN_LABEL {
        return Err("Only the BuildSquire launcher can access saved builds.".into());
    }
    let directory = webview
        .path()
        .app_local_data_dir()
        .map_err(|error| format!("Could not locate the data folder: {error}"))?;
    let app_identifier = &webview.app_handle().config().identifier;
    let legacy_directory = directory
        .parent()
        .filter(|_| directory.ends_with(app_identifier))
        .map(|parent| parent.join(LEGACY_BUNDLE_IDENTIFIER));
    tauri::async_runtime::spawn_blocking(move || {
        if let Some(legacy_directory) = legacy_directory {
            migrate_saved_builds(&directory, &legacy_directory)?;
        }
        operation(&directory)
    })
    .await
    .map_err(|error| format!("Could not access saved builds: {error}"))?
}

#[tauri::command]
pub(crate) async fn list_saved_builds(
    webview: WebviewWindow,
) -> Result<Vec<SavedBuildSummary>, String> {
    with_library(webview, |directory| {
        Ok(SavedBuilds::load(directory)?.summaries())
    })
    .await
}

#[tauri::command]
pub(crate) async fn read_saved_build(
    webview: WebviewWindow,
    key: String,
) -> Result<BuildOrder, String> {
    with_library(webview, move |directory| SavedBuilds::read(directory, &key)).await
}

#[tauri::command]
pub(crate) async fn save_build(
    webview: WebviewWindow,
    build: BuildOrder,
) -> Result<Vec<SavedBuildSummary>, String> {
    with_library(webview, move |directory| {
        SavedBuilds::upsert(directory, build)
    })
    .await
}

#[cfg(test)]
mod tests {
    use std::{
        path::PathBuf,
        sync::{
            Barrier,
            atomic::{AtomicUsize, Ordering},
        },
        thread,
        time::{SystemTime, UNIX_EPOCH},
    };

    use serde_json::{Value, json};

    use super::*;

    struct TestDirectory(PathBuf);

    impl TestDirectory {
        fn new() -> Self {
            static NEXT_ID: AtomicUsize = AtomicUsize::new(0);
            let timestamp = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos();
            let path = std::env::temp_dir().join(format!(
                "buildsquire-saved-builds-{}-{timestamp}-{}",
                std::process::id(),
                NEXT_ID.fetch_add(1, Ordering::Relaxed)
            ));
            fs::create_dir(&path).unwrap();
            Self(path)
        }
    }

    impl Drop for TestDirectory {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn guide(source_url: &str, title: &str) -> Value {
        json!({
            "id": "guide",
            "sourceUrl": source_url,
            "title": title,
            "game": "aoe2",
            "author": "Fixture author",
            "civilization": "Franks",
            "description": "Fixture build",
            "steps": [{
                "id": "step-1",
                "villagers": {"from": 11, "to": 15},
                "age": "dark",
                "actions": [{
                    "id": "action-1",
                    "description": "Build a house.",
                    "icon": "house",
                    "hotkeys": ["Q"],
                    "followUps": [{"description": "Resume gathering.", "icon": "food"}]
                }]
            }, {
                "id": "step-2",
                "villagers": {"from": 30},
                "age": "feudal",
                "actions": [{"id": "action-2", "description": "Queue scouts."}]
            }]
        })
    }

    fn save(directory: &Path, guide: &Value) -> Vec<SavedBuildSummary> {
        SavedBuilds::upsert(directory, serde_json::from_value(guide.clone()).unwrap()).unwrap()
    }

    const COMMUNITY_URL: &str = "https://aoecompanion.com/b/scouts";
    const ESSENTIAL_URL: &str = "https://aoecompanion.com/build-guides/scouts";

    #[test]
    fn migrates_the_previous_library_once_and_keeps_the_original() {
        let directory = TestDirectory::new();
        let legacy = directory.0.join(LEGACY_BUNDLE_IDENTIFIER);
        let current = directory.0.join("com.yuribrunetto.buildsquire");
        migrate_saved_builds(&current, &legacy).unwrap();
        assert!(!current.exists());

        save(&legacy, &guide(COMMUNITY_URL, "Previous scouts"));
        let original = fs::read(legacy.join(LIBRARY_FILE)).unwrap();
        migrate_saved_builds(&current, &legacy).unwrap();
        assert_eq!(fs::read(current.join(LIBRARY_FILE)).unwrap(), original);
        assert_eq!(
            SavedBuilds::load(&current).unwrap().summaries()[0].title,
            "Previous scouts"
        );

        save(&current, &guide(COMMUNITY_URL, "Updated scouts"));
        migrate_saved_builds(&current, &legacy).unwrap();
        assert_eq!(
            SavedBuilds::load(&current).unwrap().summaries()[0].title,
            "Updated scouts"
        );
        assert_eq!(fs::read(legacy.join(LIBRARY_FILE)).unwrap(), original);
    }

    #[test]
    fn retries_migration_after_a_failed_write() {
        let directory = TestDirectory::new();
        let legacy = directory.0.join(LEGACY_BUNDLE_IDENTIFIER);
        let current = directory.0.join("com.yuribrunetto.buildsquire");
        save(&legacy, &guide(COMMUNITY_URL, "Previous scouts"));
        let original = fs::read(legacy.join(LIBRARY_FILE)).unwrap();
        let blocked = current.join(PENDING_FILE);
        fs::create_dir_all(&blocked).unwrap();

        assert!(migrate_saved_builds(&current, &legacy).is_err());
        assert!(!current.join(LIBRARY_FILE).exists());
        fs::remove_dir(&blocked).unwrap();
        migrate_saved_builds(&current, &legacy).unwrap();
        assert_eq!(fs::read(current.join(LIBRARY_FILE)).unwrap(), original);
        assert_eq!(fs::read(legacy.join(LIBRARY_FILE)).unwrap(), original);
    }

    #[test]
    fn missing_library_lists_no_builds_and_leaves_the_directory_untouched() {
        let directory = TestDirectory::new();
        assert!(
            SavedBuilds::load(&directory.0)
                .unwrap()
                .summaries()
                .is_empty()
        );
        assert!(SavedBuilds::read(&directory.0, "/b/scouts").is_err());
        assert_eq!(fs::read_dir(&directory.0).unwrap().count(), 0);
    }

    #[test]
    fn reopens_complete_builds_and_refreshes_an_entry_by_canonical_source() {
        let directory = TestDirectory::new();
        let community = guide(COMMUNITY_URL, "Scouts");
        let essential = guide(ESSENTIAL_URL, "Scouts");
        save(&directory.0, &community);
        save(&directory.0, &essential);
        let saved = SavedBuilds::load(&directory.0).unwrap();
        let summaries = saved.summaries();
        assert_eq!(
            serde_json::to_value(summaries).unwrap(),
            json!([
                {"key": "/build-guides/scouts", "title": "Scouts", "stepCount": 2},
                {"key": "/b/scouts", "title": "Scouts", "stepCount": 2}
            ])
        );

        let refreshed = guide(
            &format!("{COMMUNITY_URL}/?ref=test#steps"),
            "Updated Scouts",
        );
        let summaries = save(&directory.0, &refreshed);
        assert_eq!(summaries.len(), 2);
        assert_eq!(summaries[0].key, "/b/scouts");
        assert_eq!(summaries[0].title, "Updated Scouts");

        for (key, expected) in [
            ("/b/scouts", refreshed),
            ("/build-guides/scouts", essential),
        ] {
            let loaded = SavedBuilds::read(&directory.0, key).unwrap();
            assert_eq!(serde_json::to_value(loaded).unwrap(), expected);
        }
    }

    #[test]
    fn rejects_invalid_builds_without_overwriting_committed_data() {
        let directory = TestDirectory::new();
        save(&directory.0, &guide(COMMUNITY_URL, "Scouts"));
        let file = directory.0.join(LIBRARY_FILE);
        let original = fs::read(&file).unwrap();
        let mut no_steps = guide(COMMUNITY_URL, "No steps");
        no_steps["steps"] = json!([]);
        for invalid in [
            guide("https://example.org/b/scouts", "Wrong source"),
            no_steps,
        ] {
            let build = serde_json::from_value(invalid).unwrap();
            assert!(SavedBuilds::upsert(&directory.0, build).is_err());
            assert_eq!(fs::read(&file).unwrap(), original);
        }
    }

    #[test]
    fn preserves_corrupt_and_unsupported_files() {
        let directory = TestDirectory::new();
        let file = directory.0.join(LIBRARY_FILE);
        let supported = guide(COMMUNITY_URL, "Scouts");
        let inconsistent = json!({
            "version": LIBRARY_VERSION,
            "builds": [{"key": "/wrong/key", "build": supported}]
        });
        for invalid in [
            String::from("truncated JSON"),
            json!({"version": LIBRARY_VERSION + 1, "builds": []}).to_string(),
            inconsistent.to_string(),
        ] {
            fs::write(&file, &invalid).unwrap();
            assert!(SavedBuilds::load(&directory.0).is_err());
            assert!(SavedBuilds::read(&directory.0, "/b/scouts").is_err());
            let replacement = serde_json::from_value(supported.clone()).unwrap();
            assert!(SavedBuilds::upsert(&directory.0, replacement).is_err());
            assert_eq!(fs::read_to_string(&file).unwrap(), invalid);
        }
    }

    #[test]
    fn preserves_committed_data_on_write_failure_and_can_retry() {
        let directory = TestDirectory::new();
        save(&directory.0, &guide(COMMUNITY_URL, "Scouts"));
        let file = directory.0.join(LIBRARY_FILE);
        let original = fs::read(&file).unwrap();
        let pending = directory.0.join(PENDING_FILE);
        fs::create_dir(&pending).unwrap();
        let updated = guide(COMMUNITY_URL, "Updated Scouts");
        let build = serde_json::from_value(updated.clone()).unwrap();

        assert!(SavedBuilds::upsert(&directory.0, build).is_err());
        assert_eq!(fs::read(&file).unwrap(), original);
        assert_eq!(
            SavedBuilds::read(&directory.0, "/b/scouts")
                .unwrap()
                .title(),
            "Scouts"
        );

        fs::remove_dir(&pending).unwrap();
        fs::write(&pending, "abandoned partial write").unwrap();
        assert_eq!(save(&directory.0, &updated)[0].title, "Updated Scouts");
        assert!(!pending.exists());
    }

    #[test]
    fn concurrent_writes_keep_every_build_and_return_the_committed_order() {
        let directory = TestDirectory::new();
        let barrier = Barrier::new(6);
        thread::scope(|scope| {
            for index in 0..6 {
                let directory = &directory.0;
                let barrier = &barrier;
                scope.spawn(move || {
                    let key = format!("/b/guide-{index}");
                    let build = guide(&format!("https://aoecompanion.com{key}"), "Scouts");
                    barrier.wait();
                    let summaries = save(directory, &build);
                    assert_eq!(summaries[0].key, key);
                });
            }
        });

        let saved = SavedBuilds::load(&directory.0).unwrap();
        assert_eq!(saved.summaries().len(), 6);
    }
}
