use wb_core_next::{Error, Result};

struct Flag {
    name: String,
    values: Vec<String>,
}

pub struct Args {
    positional: Vec<String>,
    flags: Vec<Flag>,
}

impl Args {
    pub fn parse(tokens: &[String]) -> Args {
        let mut positional = vec![];
        let mut flags: Vec<Flag> = vec![];
        for token in tokens {
            if token.starts_with("--") && token.len() > 2 {
                flags.push(Flag {
                    name: token.clone(),
                    values: vec![],
                });
            } else {
                match flags.last_mut() {
                    Some(flag) => flag.values.push(token.clone()),
                    None => positional.push(token.clone()),
                }
            }
        }
        Args { positional, flags }
    }

    pub fn typed(&self) -> String {
        self.positional.join(" ")
    }

    pub fn first(&self) -> Option<&str> {
        self.positional.first().map(String::as_str)
    }

    pub fn position(&self, name: &str) -> Option<usize> {
        self.flags.iter().position(|f| f.name == name)
    }

    pub fn take_all(&mut self, name: &str) -> Result<Vec<(usize, String)>> {
        let mut found = vec![];
        let mut kept = vec![];
        for (at, flag) in std::mem::take(&mut self.flags).into_iter().enumerate() {
            if flag.name == name {
                if flag.values.is_empty() {
                    return Err(Error::new(format!("{name} needs a value after it.")));
                }
                found.push((at, flag.values.join(" ")));
            } else {
                kept.push(flag);
            }
        }
        self.flags = kept;
        Ok(found)
    }

    pub fn take_value(&mut self, name: &str) -> Result<Option<String>> {
        let mut found = self.take_all(name)?;
        match found.len() {
            0 => Ok(None),
            1 => Ok(found.pop().map(|(_, value)| value)),
            _ => Err(Error::new(format!(
                "{name} is written twice; write it once."
            ))),
        }
    }

    pub fn take_flag(&mut self, name: &str) -> Result<bool> {
        let Some(at) = self.position(name) else {
            return Ok(false);
        };
        let flag = self.flags.remove(at);
        if flag.values.is_empty() {
            Ok(true)
        } else {
            Err(Error::new(format!(
                "{name} takes no value, but “{}” follows it.",
                flag.values.join(" ")
            )))
        }
    }

    pub fn finish(&self) -> Result<()> {
        match self.flags.first() {
            Some(flag) => Err(Error::new(format!(
                "{} is not an option of this command. Run wb-next help to see the commands.",
                flag.name
            ))),
            None => Ok(()),
        }
    }
}
