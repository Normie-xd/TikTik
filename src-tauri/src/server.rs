use crate::db::{Database, PushSubscriptionData, SyncPayload};
use axum::{
    extract::State,
    http::StatusCode,
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tower_http::cors::{Any, CorsLayer};
use tower_http::services::{ServeDir, ServeFile};

#[derive(Clone)]
pub struct AppState {
    pub db: Database,
    pub port: u16,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncRequest {
    pub since: i64,
    pub changes: SyncPayload,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncResponse {
    pub server_time: i64,
    pub changes: SyncPayload,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthResponse {
    pub ok: bool,
    pub server_time: i64,
    pub version: String,
    pub local_ip: Option<String>,
    pub port: u16,
}

async fn health(State(state): State<AppState>) -> Json<HealthResponse> {
    let local_ip = local_ip_address::local_ip().ok().map(|ip| ip.to_string());
    Json(HealthResponse {
        ok: true,
        server_time: chrono::Utc::now().timestamp_millis(),
        version: "1.0.0".to_string(),
        local_ip,
        port: state.port,
    })
}

async fn sync_handler(
    State(state): State<AppState>,
    Json(req): Json<SyncRequest>,
) -> Result<Json<SyncResponse>, (StatusCode, String)> {
    match state.db.apply_and_pull(req.since, req.changes) {
        Ok((server_time, changes)) => Ok(Json(SyncResponse {
            server_time,
            changes,
        })),
        Err(e) => Err((StatusCode::INTERNAL_SERVER_ERROR, e.to_string())),
    }
}

async fn push_subscribe(
    State(state): State<AppState>,
    Json(sub): Json<PushSubscriptionData>,
) -> Result<StatusCode, (StatusCode, String)> {
    state
        .db
        .save_push_subscription(sub)
        .map(|_| StatusCode::OK)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))
}

pub async fn start_server(db: Database, dist_dir: Option<PathBuf>, port: u16) {
    let state = AppState { db, port };
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let mut app = Router::new()
        .route("/api/health", get(health))
        .route("/api/sync", post(sync_handler))
        .route("/api/push/subscribe", post(push_subscribe))
        .with_state(state)
        .layer(cors);

    if let Some(dir) = dist_dir {
        if dir.exists() {
            let assets_dir = dir.join("assets");
            let index = dir.join("index.html");
            let serve = ServeDir::new(&dir).not_found_service(ServeFile::new(index));
            if assets_dir.exists() {
                app = app.nest_service("/assets", ServeDir::new(assets_dir));
            }
            app = app.fallback_service(serve);
        }
    }

    let addr = format!("0.0.0.0:{}", port);
    if let Ok(listener) = tokio::net::TcpListener::bind(&addr).await {
        let _ = axum::serve(listener, app).await;
    }
}
