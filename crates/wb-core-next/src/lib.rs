#![warn(
    clippy::format_push_string,
    clippy::format_collect,
    clippy::needless_pass_by_ref_mut,
    clippy::needless_pass_by_value,
    clippy::redundant_clone,
    clippy::assigning_clones,
    clippy::implicit_clone,
    clippy::inefficient_to_string,
    clippy::trivially_copy_pass_by_ref,
    clippy::large_types_passed_by_value,
    clippy::large_enum_variant,
    clippy::large_stack_arrays,
    clippy::needless_collect,
    clippy::cast_possible_truncation,
    clippy::cast_possible_wrap,
    clippy::cast_sign_loss,
    clippy::unnecessary_wraps,
    clippy::unused_self,
    clippy::redundant_closure_for_method_calls,
    clippy::map_unwrap_or,
    clippy::case_sensitive_file_extension_comparisons
)]

pub mod annotation;
pub mod annotation_move;
pub mod bible;
mod database;
pub mod legend;
pub mod margin_note;
pub mod reference;
pub mod study_folder;
pub mod style;

use std::fmt;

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
