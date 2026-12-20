mod ai;

use serde::Serialize;
use tauri_plugin_sql::{Migration, MigrationKind};

/// SQLite database for saved exams, class lists and TP banks, in the app's config folder.
const DATABASE_URL: &str = "sqlite:qoreksiin.db";

#[derive(Debug, Serialize)]
pub struct AppInfo {
    version: String,
    os: &'static str,
    arch: &'static str,
}

/// Basic build/platform info, shown on the About page.
#[tauri::command]
fn app_info(app: tauri::AppHandle) -> AppInfo {
    AppInfo {
        version: app.package_info().version.to_string(),
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
    }
}

/// Whether this build can check for updates: release builds get the updater's public key from
/// the build workflow; local and unsigned builds have none.
#[tauri::command]
fn updater_configured(app: tauri::AppHandle) -> bool {
    app.config()
        .plugins
        .0
        .get("updater")
        .and_then(|u| u.get("pubkey"))
        .and_then(|k| k.as_str())
        .is_some_and(|k| !k.trim().is_empty())
}

/// Database schema changes, applied in order when the frontend opens the database. Never edit a
/// migration that has shipped (its checksum is stored); add a new one instead.
fn migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "create exams",
            // Columns other than `data` are copies of fields in it, kept for listing and sorting.
            sql: "CREATE TABLE exams (
            id TEXT PRIMARY KEY NOT NULL,
            title TEXT NOT NULL,
            subject TEXT NOT NULL DEFAULT '',
            exam_date TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            question_count INTEGER NOT NULL DEFAULT 0,
            student_count INTEGER NOT NULL DEFAULT 0,
            class_names TEXT NOT NULL DEFAULT '[]',
            data TEXT NOT NULL
        );
        CREATE INDEX exams_updated_at ON exams (updated_at);",
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "create classes",
            // Saved class lists; `name` and `student_count` are copies of fields in `data`.
            sql: "CREATE TABLE classes (
                id TEXT PRIMARY KEY NOT NULL,
                name TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                student_count INTEGER NOT NULL DEFAULT 0,
                data TEXT NOT NULL
            );",
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "create objective banks",
            // Saved learning objectives (bank TP) per subject; other columns copy fields in `data`.
            sql: "CREATE TABLE objective_banks (
                id TEXT PRIMARY KEY NOT NULL,
                subject TEXT NOT NULL DEFAULT '',
                label TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                objective_count INTEGER NOT NULL DEFAULT 0,
                data TEXT NOT NULL
            );",
            kind: MigrationKind::Up,
        },
    ]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(DATABASE_URL, migrations())
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            app_info,
            updater_configured,
            ai::ai_key_status,
            ai::ai_key_save,
            ai::ai_key_delete,
            ai::ai_send
        ])
        .run(tauri::generate_context!())
        .expect("error while running Qoreksiin");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn migrations_are_numbered_in_order() {
        let versions: Vec<i64> = migrations().iter().map(|m| m.version).collect();
        let expected: Vec<i64> = (1..=versions.len() as i64).collect();
        assert_eq!(versions, expected);
    }
}
