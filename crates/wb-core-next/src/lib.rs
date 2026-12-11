//! A module uses only the modules in the layers below its own, so no two modules need each other and each can be
//! read, tested and changed alone. `scripts/scan/core-layers.mjs` holds the layers and enforces them.

pub mod bible;
mod database;
pub mod reference;
pub mod study_folder;

use std::fmt;

/// Written for the person, not a developer, because the window and `wb` show it as it is.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Error(String);

impl Error {
    pub fn new(message: impl Into<String>) -> Error {
        Error(message.into())
    }

    pub fn message(&self) -> &str {
        &self.0
    }
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for Error {}

pub type Result<T> = std::result::Result<T, Error>;
