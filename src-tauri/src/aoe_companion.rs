use std::time::Duration;

use reqwest::{Client, Url, redirect::Policy};
use serde::Serialize;
use tauri::WebviewWindow;

const REQUEST_TIMEOUT: Duration = Duration::from_secs(15);
const MAX_REDIRECTS: usize = 5;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct GuideResponse {
    source_url: String,
    html: String,
}

fn is_guide_url(url: &Url) -> bool {
    if url.scheme() != "https"
        || url.host_str() != Some("aoecompanion.com")
        || url.port().is_some()
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return false;
    }

    let path = url.path().strip_suffix('/').unwrap_or(url.path());
    let Some(slug) = path
        .strip_prefix("/b/")
        .or_else(|| path.strip_prefix("/build-guides/"))
    else {
        return false;
    };
    !slug.is_empty()
        && slug
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
}

fn parse_guide_url(input: &str) -> Result<Url, &'static str> {
    let mut url = Url::parse(input.trim())
        .ok()
        .filter(is_guide_url)
        .ok_or("Enter a public HTTPS AoE Companion community or essential guide URL.")?;
    url.set_fragment(None);
    Ok(url)
}

fn guide_client() -> Result<Client, reqwest::Error> {
    Client::builder()
        .timeout(REQUEST_TIMEOUT)
        .redirect(Policy::custom(|attempt| {
            if !is_guide_url(attempt.url()) {
                return attempt.error("Redirect outside AoE Companion guide URLs");
            }
            if attempt.previous().len() > MAX_REDIRECTS {
                return attempt.error("Too many guide redirects");
            }
            attempt.follow()
        }))
        .build()
}

#[tauri::command]
pub(crate) async fn fetch_aoe_companion_guide(
    webview: WebviewWindow,
    url: String,
) -> Result<GuideResponse, String> {
    if webview.label() != "main" {
        return Err("Only the Floaty launcher can fetch a guide.".into());
    }

    let url = parse_guide_url(&url)?;
    let client = guide_client().map_err(|_| "Could not start the guide request.")?;
    let response = client.get(url).send().await.map_err(|error| {
        if error.is_timeout() {
            "AoE Companion did not respond in time."
        } else if error.is_redirect() {
            "AoE Companion redirected the request outside the supported guide flow."
        } else {
            "Could not reach AoE Companion."
        }
    })?;
    if !response.status().is_success() {
        return Err(format!(
            "AoE Companion returned HTTP {}.",
            response.status().as_u16()
        ));
    }

    let source_url = response.url().to_string();
    let html = response.text().await.map_err(|error| {
        if error.is_timeout() {
            "AoE Companion did not finish sending the guide in time."
        } else {
            "Could not read the AoE Companion guide."
        }
    })?;
    Ok(GuideResponse { source_url, html })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        io::{Read, Write},
        net::TcpListener,
        thread,
    };

    #[test]
    fn accepts_both_guide_paths_and_drops_fragments() {
        for path in ["/b/zhqw0x6kjq8", "/build-guides/dark-age-rush-archers"] {
            let canonical = format!("https://aoecompanion.com{path}");
            assert_eq!(
                parse_guide_url(&format!(" {canonical}#steps "))
                    .unwrap()
                    .as_str(),
                canonical
            );
        }
    }

    #[test]
    fn rejects_unsupported_origins_and_paths() {
        for url in [
            "",
            "https://example.com/b/id",
            "https://aoecompanion.com.evil.example/b/id",
            "https://aoecompanion.com@evil.example/b/id",
            "https://user@aoecompanion.com/b/id",
            "http://aoecompanion.com/b/id",
            "https://aoecompanion.com:444/b/id",
            "https://aoecompanion.com/build-guides",
            "https://aoecompanion.com/b/id/other",
            "https://aoecompanion.com/b/%2e%2e/other",
            "https://aoecompanion.com/b/id%2fother",
        ] {
            assert!(parse_guide_url(url).is_err(), "accepted {url}");
        }
    }

    #[test]
    fn refuses_redirect_outside_guide_paths() {
        let server = TcpListener::bind("127.0.0.1:0").unwrap();
        let address = server.local_addr().unwrap();
        let handler = thread::spawn(move || {
            let (mut stream, _) = server.accept().unwrap();
            let mut request = [0; 1024];
            assert!(stream.read(&mut request).unwrap() > 0);
            stream
                .write_all(b"HTTP/1.1 302 Found\r\nLocation: https://aoecompanion.com/stats\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
                .unwrap();
        });
        let error = tauri::async_runtime::block_on(async {
            guide_client()
                .unwrap()
                .get(format!("http://{address}/"))
                .send()
                .await
                .unwrap_err()
        });
        assert!(error.is_redirect(), "{error:?}");
        handler.join().unwrap();
    }
}
