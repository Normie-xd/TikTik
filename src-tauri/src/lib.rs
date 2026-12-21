mod db;
mod server;

use db::Database;
use serde::Serialize;
use std::path::PathBuf;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    Manager, WindowEvent,
};

pub const SERVER_PORT: u16 = 4772;

#[cfg(target_os = "windows")]
fn kill_other_tiktik_instances() {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;
    let pid = std::process::id();
    let filter = format!("PID ne {}", pid);
    let _ = std::process::Command::new("taskkill")
        .args(["/F", "/FI", &filter, "/IM", "tiktik.exe"])
        .creation_flags(CREATE_NO_WINDOW)
        .output();
}

#[cfg(not(target_os = "windows"))]
fn kill_other_tiktik_instances() {}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerInfo {
    pub port: u16,
    pub local_ip: Option<String>,
    pub local_url: String,
    pub lan_url: Option<String>,
}

#[tauri::command]
fn get_server_info() -> ServerInfo {
    let local_ip = local_ip_address::local_ip().ok().map(|ip| ip.to_string());
    let lan_url = local_ip
        .as_ref()
        .map(|ip| format!("http://{}:{}", ip, SERVER_PORT));
    ServerInfo {
        port: SERVER_PORT,
        local_ip,
        local_url: format!("http://127.0.0.1:{}", SERVER_PORT),
        lan_url,
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    kill_other_tiktik_instances();

    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![get_server_info])
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| PathBuf::from("."));
            let db_path = data_dir.join("tiktik.db");
            let db = Database::open(db_path).expect("failed to open SQLite database");

            // Resolve dist directory for serving PWA static assets
            let dist_dir = app
                .path()
                .resource_dir()
                .ok()
                .map(|p| p.join("dist"))
                .filter(|p| p.exists())
                .or_else(|| {
                    app.path()
                        .resource_dir()
                        .ok()
                        .map(|p| p.join("_up_").join("dist"))
                        .filter(|p| p.exists())
                })
                .or_else(|| {
                    let manifest_dist = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../dist");
                    if manifest_dist.exists() {
                        Some(manifest_dist)
                    } else {
                        let dev_dist = PathBuf::from("../dist");
                        if dev_dist.exists() {
                            Some(dev_dist)
                        } else {
                            let cur_dist = PathBuf::from("dist");
                            if cur_dist.exists() {
                                Some(cur_dist)
                            } else {
                                None
                            }
                        }
                    }
                });

            tauri::async_runtime::spawn(async move {
                server::start_server(db, dist_dir, SERVER_PORT).await;
            });

            // System tray so TikTik sync server stays alive when window is closed
            let show_item = MenuItem::with_id(app, "show", "Open TikTik", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let _tray = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("TikTik (Sync Server Active)")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    "quit" => {
                        kill_other_tiktik_instances();
                        app.exit(0);
                        std::process::exit(0);
                    }
                    _ => {}
                })
                .build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { .. } = event {
                kill_other_tiktik_instances();
                window.app_handle().exit(0);
                std::process::exit(0);
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
