use std::time::Duration;

use reqwest::{Client, ClientBuilder, Url, redirect::Policy};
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

    let path = guide_path(url);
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

fn guide_path(url: &Url) -> &str {
    url.path().strip_suffix('/').unwrap_or(url.path())
}

fn parse_guide_url(input: &str) -> Result<Url, &'static str> {
    let mut url = Url::parse(input.trim())
        .ok()
        .filter(is_guide_url)
        .ok_or("Enter a public HTTPS AoE Companion community or essential guide URL.")?;
    url.set_fragment(None);
    Ok(url)
}

pub(crate) fn guide_key(source_url: &str) -> Option<String> {
    parse_guide_url(source_url)
        .ok()
        .map(|url| guide_path(&url).to_owned())
}

fn check_guide_redirect(url: &Url, hop: usize) -> Result<(), &'static str> {
    if !is_guide_url(url) {
        return Err("Redirect outside AoE Companion guide URLs");
    }
    if hop > MAX_REDIRECTS {
        return Err("Too many guide redirects");
    }
    Ok(())
}

fn guide_client_builder() -> ClientBuilder {
    Client::builder()
        .timeout(REQUEST_TIMEOUT)
        .redirect(Policy::custom(|attempt| {
            match check_guide_redirect(attempt.url(), attempt.previous().len()) {
                Ok(()) => attempt.follow(),
                Err(error) => attempt.error(error),
            }
        }))
}

#[tauri::command]
pub(crate) async fn fetch_aoe_companion_guide(
    webview: WebviewWindow,
    url: String,
) -> Result<GuideResponse, String> {
    if webview.label() != "main" {
        return Err("Only the BuildSquire launcher can fetch a guide.".into());
    }

    let url = parse_guide_url(&url)?;
    let client = guide_client_builder()
        .build()
        .map_err(|_| "Could not start the guide request.")?;
    request_guide(&client, url).await
}

async fn request_guide(client: &Client, url: Url) -> Result<GuideResponse, String> {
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
        io::{BufRead, BufReader, ErrorKind, Write},
        net::TcpListener,
        sync::mpsc::{RecvTimeoutError, channel},
        thread,
    };

    const FIXTURE_TIMEOUT: Duration = Duration::from_secs(3);

    fn request_fixture(response: &[u8], stall: bool) -> (Url, Result<GuideResponse, String>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        listener.set_nonblocking(true).unwrap();
        let address = listener.local_addr().unwrap();
        let url = Url::parse(&format!("http://{address}/fixture")).unwrap();
        let timeout = if stall {
            Duration::from_millis(500)
        } else {
            FIXTURE_TIMEOUT
        };
        let client = guide_client_builder()
            .no_proxy()
            .resolve("aoecompanion.com", address)
            .timeout(timeout)
            .build()
            .unwrap();

        thread::scope(|scope| {
            let (complete, completed) = channel();
            let handler = scope.spawn(move || {
                let mut stream = loop {
                    match listener.accept() {
                        Ok((stream, _)) => break stream,
                        Err(error) if error.kind() == ErrorKind::WouldBlock => {
                            assert_eq!(
                                completed.recv_timeout(Duration::from_millis(1)),
                                Err(RecvTimeoutError::Timeout),
                                "guide request finished before reaching the fixture",
                            );
                        }
                        Err(error) => panic!("could not accept guide request: {error}"),
                    }
                };
                stream.set_read_timeout(Some(FIXTURE_TIMEOUT)).unwrap();
                stream.set_write_timeout(Some(FIXTURE_TIMEOUT)).unwrap();
                let mut reader = BufReader::new(&stream);
                loop {
                    let mut line = String::new();
                    assert!(reader.read_line(&mut line).unwrap() > 0);
                    if line == "\r\n" {
                        break;
                    }
                }
                stream.write_all(response).unwrap();
                if stall {
                    completed.recv_timeout(FIXTURE_TIMEOUT).unwrap();
                }
            });

            let result = tauri::async_runtime::block_on(request_guide(&client, url.clone()));
            let _ = complete.send(());
            handler.join().unwrap();
            (url, result)
        })
    }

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
    fn allows_in_scope_redirects_through_the_limit() {
        for path in ["/b/test-guide", "/build-guides/test-guide"] {
            let url = Url::parse(&format!("https://aoecompanion.com{path}")).unwrap();
            assert_eq!(check_guide_redirect(&url, 1), Ok(()));
            assert_eq!(check_guide_redirect(&url, MAX_REDIRECTS), Ok(()));
            assert_eq!(
                check_guide_redirect(&url, MAX_REDIRECTS + 1),
                Err("Too many guide redirects"),
            );
        }
    }

    #[test]
    fn refuses_redirect_outside_guide_paths() {
        let (_, result) = request_fixture(
            b"HTTP/1.1 302 Found\r\nLocation: https://aoecompanion.com/stats\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
            false,
        );
        assert_eq!(
            result.err().as_deref(),
            Some("AoE Companion redirected the request outside the supported guide flow."),
        );
    }

    #[test]
    fn reads_successful_guide_response() {
        let (url, result) = request_fixture(
            b"HTTP/1.1 200 OK\r\nContent-Length: 14\r\nConnection: close\r\n\r\n<h1>Guide</h1>",
            false,
        );
        assert_eq!(
            serde_json::to_value(result.unwrap()).unwrap(),
            serde_json::json!({ "sourceUrl": url.as_str(), "html": "<h1>Guide</h1>" }),
        );
    }

    #[test]
    fn reports_http_failure() {
        let (_, result) = request_fixture(
            b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
            false,
        );
        assert_eq!(
            result.err().as_deref(),
            Some("AoE Companion returned HTTP 404."),
        );
    }

    #[test]
    fn reports_connection_closed_without_a_response() {
        let (_, result) = request_fixture(b"", false);
        assert_eq!(
            result.err().as_deref(),
            Some("Could not reach AoE Companion.")
        );
    }

    #[test]
    fn reports_timeout_before_response_headers() {
        let (_, result) = request_fixture(b"", true);
        assert_eq!(
            result.err().as_deref(),
            Some("AoE Companion did not respond in time."),
        );
    }

    #[test]
    fn reports_timeout_while_reading_body() {
        let (_, result) = request_fixture(b"HTTP/1.1 200 OK\r\nContent-Length: 64\r\n\r\n", true);
        assert_eq!(
            result.err().as_deref(),
            Some("AoE Companion did not finish sending the guide in time."),
        );
    }

    #[test]
    fn rejects_truncated_response_body() {
        let (_, result) = request_fixture(
            b"HTTP/1.1 200 OK\r\nContent-Length: 64\r\nConnection: close\r\n\r\n<h1>Guide</h1>",
            false,
        );
        assert_eq!(
            result.err().as_deref(),
            Some("Could not read the AoE Companion guide."),
        );
    }
}
