use crate::{Error, Result};
use rusqlite::{Connection, OpenFlags};
use std::path::Path;
use std::time::UNIX_EPOCH;

pub struct Database {
    conn: Connection,
    name: &'static str,
    signature: Signature,
}

/// Lets a result worked out from a reference work tell that the work's file has changed since.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Signature {
    len: u64,
    modified_ns: u128,
}

impl Database {
    pub fn open(path: &Path, name: &'static str, setting: &str) -> Result<Database> {
        let missing = || {
            Error::new(format!(
                "There is no {name} at {}. Set {setting} to where the file is.",
                path.display()
            ))
        };
        let meta = std::fs::metadata(path).map_err(|_| missing())?;
        if !meta.is_file() {
            return Err(missing());
        }
        let conn = Connection::open_with_flags(
            path,
            OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
        )
        .map_err(|e| unreadable(name, &e))?;
        // The flag guards the file; query_only also refuses temporary tables and attached files.
        conn.pragma_update(None, "query_only", true)
            .map_err(|e| unreadable(name, &e))?;
        let modified_ns = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map_or(0, |d| d.as_nanos());
        Ok(Database {
            conn,
            name,
            signature: Signature {
                len: meta.len(),
                modified_ns,
            },
        })
    }

    pub fn signature(&self) -> Signature {
        self.signature
    }

    pub fn conn(&self) -> &Connection {
        &self.conn
    }

    pub fn read<T>(&self, result: rusqlite::Result<T>) -> Result<T> {
        result.map_err(|e| unreadable(self.name, &e))
    }
}

fn unreadable(name: &str, e: &rusqlite::Error) -> Error {
    Error::new(format!("The {name} could not be read: {e}."))
}
