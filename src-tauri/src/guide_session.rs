use std::sync::{Mutex, MutexGuard};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, EventTarget, State, WebviewWindow};

use crate::{MAIN_LABEL, OVERLAY_LABEL};

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct BuildOrder {
    id: String,
    title: String,
    game: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    civilization: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    description: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    author: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    source_url: Option<String>,
    steps: Vec<BuildStep>,
}

#[derive(Clone, Deserialize, Serialize)]
struct BuildStep {
    id: String,
    villagers: VillagerRange,
    #[serde(skip_serializing_if = "Option::is_none")]
    age: Option<Age>,
    actions: Vec<BuildAction>,
}

#[derive(Clone, Deserialize, Serialize)]
struct VillagerRange {
    from: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    to: Option<u64>,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum Age {
    Dark,
    Feudal,
    Castle,
    Imperial,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct BuildAction {
    id: String,
    description: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    icon: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    hotkeys: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    follow_ups: Option<Vec<FollowUpAction>>,
}

#[derive(Clone, Deserialize, Serialize)]
struct FollowUpAction {
    description: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    icon: Option<String>,
}

impl BuildOrder {
    pub(crate) fn title(&self) -> &str {
        &self.title
    }

    pub(crate) fn source_url(&self) -> Option<&str> {
        self.source_url.as_deref()
    }

    pub(crate) fn step_count(&self) -> usize {
        self.steps.len()
    }

    pub(crate) fn is_usable(&self) -> bool {
        !self.id.trim().is_empty()
            && !self.title.trim().is_empty()
            && !self.game.trim().is_empty()
            && !self.steps.is_empty()
            && self.steps.iter().all(|step| {
                !step.id.trim().is_empty()
                    && step.villagers.to.is_none_or(|to| to >= step.villagers.from)
                    && !step.actions.is_empty()
                    && step.actions.iter().all(|action| {
                        !action.id.trim().is_empty()
                            && !action.description.trim().is_empty()
                            && action.follow_ups.as_ref().is_none_or(|follow_ups| {
                                follow_ups
                                    .iter()
                                    .all(|follow_up| !follow_up.description.trim().is_empty())
                            })
                    })
            })
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct GuideSnapshot {
    build: BuildOrder,
    step_index: usize,
    generation: u64,
    revision: u64,
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum StepDirection {
    Back,
    Next,
}

#[derive(Default)]
pub(crate) struct GuideSession(Mutex<Option<GuideSnapshot>>);

impl GuideSession {
    fn lock(&self) -> Result<MutexGuard<'_, Option<GuideSnapshot>>, String> {
        self.0
            .lock()
            .map_err(|_| "Could not access the guide session.".into())
    }

    fn snapshot(&self) -> Result<Option<GuideSnapshot>, String> {
        Ok(self.lock()?.clone())
    }

    pub(crate) fn has_guide(&self) -> Result<bool, String> {
        Ok(self.lock()?.is_some())
    }

    fn replace(&self, build: BuildOrder) -> Result<GuideSnapshot, String> {
        if !build.is_usable() {
            return Err("The imported guide has missing or invalid step details.".into());
        }

        let mut active = self.lock()?;
        let snapshot = GuideSnapshot {
            build,
            step_index: 0,
            generation: active.as_ref().map_or(1, |current| current.generation + 1),
            revision: active.as_ref().map_or(1, |current| current.revision + 1),
        };
        *active = Some(snapshot.clone());
        Ok(snapshot)
    }

    fn move_step(
        &self,
        generation: u64,
        direction: StepDirection,
    ) -> Result<Option<GuideSnapshot>, String> {
        let mut active = self.lock()?;
        if let Some(current) = active.as_mut()
            && current.generation == generation
        {
            let index = match direction {
                StepDirection::Back => current.step_index.saturating_sub(1),
                StepDirection::Next => (current.step_index + 1).min(current.build.steps.len() - 1),
            };
            if index != current.step_index {
                current.step_index = index;
                current.revision += 1;
            }
        }
        Ok(active.clone())
    }
}

#[tauri::command]
pub(crate) fn get_guide_session(
    webview: WebviewWindow,
    state: State<'_, GuideSession>,
) -> Result<Option<GuideSnapshot>, String> {
    match webview.label() {
        MAIN_LABEL | OVERLAY_LABEL => state.snapshot(),
        _ => Err("This window cannot access the guide session.".into()),
    }
}

#[tauri::command]
pub(crate) fn replace_guide(
    app: AppHandle,
    webview: WebviewWindow,
    state: State<'_, GuideSession>,
    build: BuildOrder,
) -> Result<GuideSnapshot, String> {
    if webview.label() != MAIN_LABEL {
        return Err("Only the BuildSquire launcher can replace a guide.".into());
    }

    let snapshot = state.replace(build)?;
    if let Err(error) = app.emit_to(
        EventTarget::webview_window(OVERLAY_LABEL),
        "guide-replaced",
        &snapshot,
    ) {
        eprintln!("Could not notify the overlay about the guide replacement: {error}");
    }
    Ok(snapshot)
}

#[tauri::command]
pub(crate) fn move_guide_step(
    app: AppHandle,
    webview: WebviewWindow,
    state: State<'_, GuideSession>,
    generation: u64,
    direction: StepDirection,
) -> Result<Option<GuideSnapshot>, String> {
    if webview.label() != OVERLAY_LABEL {
        return Err("Only the BuildSquire overlay can change guide steps.".into());
    }
    let snapshot = state.move_step(generation, direction)?;
    if let Some(current) = &snapshot
        && let Err(error) = app.emit_to(
            EventTarget::webview_window(MAIN_LABEL),
            "guide-progress",
            current,
        )
    {
        eprintln!("Could not notify the launcher about guide progress: {error}");
    }
    Ok(snapshot)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn build(id: &str, step_count: usize) -> BuildOrder {
        let steps: Vec<_> = (1..=step_count)
            .map(|index| {
                json!({
                    "id": format!("step-{index}"),
                    "villagers": { "from": index },
                    "actions": [{
                        "id": "prepare",
                        "description": "Prepare for the next step.",
                        "followUps": [{ "description": "Continue production." }]
                    }]
                })
            })
            .collect();
        serde_json::from_value(json!({ "id": id, "title": id, "game": "aoe2", "steps": steps }))
            .unwrap()
    }

    #[test]
    fn a_session_starts_empty_and_a_new_session_discards_progress() {
        let session = GuideSession::default();
        assert!(!session.has_guide().unwrap());
        assert!(session.snapshot().unwrap().is_none());
        assert!(session.move_step(1, StepDirection::Next).unwrap().is_none());

        let opened = session.replace(build("guide", 2)).unwrap();
        session
            .move_step(opened.generation, StepDirection::Next)
            .unwrap();
        assert_eq!(session.snapshot().unwrap().unwrap().step_index, 1);
        assert!(GuideSession::default().snapshot().unwrap().is_none());
    }

    #[test]
    fn movement_resumes_from_the_shared_index_and_stays_within_the_guide() {
        let session = GuideSession::default();
        let opened = session.replace(build("guide", 2)).unwrap();
        let navigate = |direction| {
            session
                .move_step(opened.generation, direction)
                .unwrap()
                .unwrap()
        };
        assert_eq!(navigate(StepDirection::Back).revision, opened.revision);
        let second = navigate(StepDirection::Next);
        assert_eq!(second.step_index, 1);
        assert_eq!(session.snapshot().unwrap().unwrap().step_index, 1);
        assert_eq!(second.revision, opened.revision + 1);
        assert_eq!(navigate(StepDirection::Next).revision, second.revision);
        assert_eq!(navigate(StepDirection::Back).step_index, 0);
    }

    #[test]
    fn replacement_resets_progress_and_late_navigation_cannot_advance_it() {
        let session = GuideSession::default();
        let original = session.replace(build("old-guide", 3)).unwrap();
        let previous = session
            .move_step(original.generation, StepDirection::Next)
            .unwrap()
            .unwrap();
        let replacement = session.replace(build("new-guide", 2)).unwrap();
        assert_eq!(replacement.step_index, 0);
        assert_eq!(replacement.generation, original.generation + 1);
        assert_eq!(replacement.revision, previous.revision + 1);

        let after_late_move = session
            .move_step(original.generation, StepDirection::Next)
            .unwrap()
            .unwrap();
        assert_eq!(after_late_move.build.id, "new-guide");
        assert_eq!(after_late_move.step_index, 0);
        assert_eq!(after_late_move.revision, replacement.revision);
        assert_eq!(
            session
                .move_step(replacement.generation, StepDirection::Next)
                .unwrap()
                .unwrap()
                .step_index,
            1
        );
    }

    #[test]
    fn a_one_step_guide_stays_on_its_only_step() {
        let session = GuideSession::default();
        let opened = session.replace(build("guide", 1)).unwrap();
        for direction in [StepDirection::Back, StepDirection::Next] {
            let current = session
                .move_step(opened.generation, direction)
                .unwrap()
                .unwrap();
            assert_eq!(current.step_index, 0);
            assert_eq!(current.revision, opened.revision);
        }
    }

    #[test]
    fn invalid_replacement_leaves_the_previous_guide_and_index_intact() {
        let session = GuideSession::default();
        let opened = session.replace(build("guide", 2)).unwrap();
        let previous = session
            .move_step(opened.generation, StepDirection::Next)
            .unwrap()
            .unwrap();
        let expected = serde_json::to_value(previous).unwrap();
        let candidate = serde_json::to_value(build("candidate", 2)).unwrap();

        for (field, invalid_value) in [
            ("/id", json!(" ")),
            ("/title", json!(" ")),
            ("/game", json!(" ")),
            ("/steps", json!([])),
            ("/steps/1/id", json!(" ")),
            ("/steps/1/villagers", json!({ "from": 9, "to": 8 })),
            ("/steps/1/actions", json!([])),
            ("/steps/1/actions/0/id", json!(" ")),
            ("/steps/1/actions/0/description", json!(" ")),
            ("/steps/1/actions/0/followUps/0/description", json!(" ")),
        ] {
            let mut invalid = candidate.clone();
            *invalid.pointer_mut(field).unwrap() = invalid_value;
            let invalid = serde_json::from_value(invalid).unwrap();
            assert!(session.replace(invalid).is_err(), "accepted {field}");
            assert_eq!(
                serde_json::to_value(session.snapshot().unwrap().unwrap()).unwrap(),
                expected,
                "snapshot changed after rejecting {field}",
            );
        }
    }

    #[test]
    fn snapshot_serialization_preserves_shared_model_fields() {
        let build = json!({
            "id": "b/fixture",
            "title": "Practice guide",
            "game": "aoe2",
            "sourceUrl": "https://aoecompanion.com/b/fixture",
            "steps": [
                {
                    "id": "step-1",
                    "villagers": { "from": 4, "to": 6 },
                    "age": "dark",
                    "actions": [{
                        "id": "prepare",
                        "description": "Prepare for the next step.",
                        "followUps": [
                            { "description": "Continue production." },
                            { "description": "Send the scout." }
                        ]
                    }, { "id": "collect", "description": "Collect wood." }]
                },
                {
                    "id": "step-2",
                    "villagers": { "from": 30 },
                    "actions": [{ "id": "collect", "description": "Collect food." }]
                }
            ]
        });
        let session = GuideSession::default();
        let opened = session
            .replace(serde_json::from_value(build.clone()).unwrap())
            .unwrap();
        let moved = session
            .move_step(opened.generation, StepDirection::Next)
            .unwrap()
            .unwrap();

        assert_eq!(
            serde_json::to_value(moved).unwrap(),
            json!({ "build": build, "stepIndex": 1, "generation": 1, "revision": 2 }),
        );
    }
}
