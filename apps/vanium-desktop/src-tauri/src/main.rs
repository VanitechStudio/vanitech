#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::env;
use tauri::plugin::Builder as PluginBuilder;
use url::Url;

const DEFAULT_APP_URL: &str = "https://vanium.cloud";

fn resolved_target_url() -> String {
    env::var("VANIUM_DESKTOP_URL")
        .ok()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| DEFAULT_APP_URL.to_string())
}

fn normalize_origin(input: &str) -> Option<String> {
    let parsed = Url::parse(input).ok()?;
    let host = parsed.host_str()?;
    let mut origin = format!("{}://{}", parsed.scheme(), host);

    if let Some(port) = parsed.port() {
        origin.push(':');
        origin.push_str(&port.to_string());
    }

    Some(origin)
}

fn is_internal_navigation(url: &Url, app_origin: &str) -> bool {
    if matches!(url.scheme(), "tauri" | "about" | "data" | "blob") {
        return true;
    }

    normalize_origin(url.as_str())
        .map(|origin| origin == app_origin || origin == "http://localhost:1420")
        .unwrap_or(false)
}

fn main() {
    let app_origin = normalize_origin(&resolved_target_url())
        .unwrap_or_else(|| "https://vanium.cloud".to_string());

    tauri::Builder::default()
        .plugin(
            PluginBuilder::<tauri::Wry, ()>::new("navigation-guard")
                .on_navigation(move |_window, url| {
                    if is_internal_navigation(url, &app_origin) {
                        return true;
                    }

                    let _ = webbrowser::open(url.as_str());
                    false
                })
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("error while running Vanium Desktop");
}
