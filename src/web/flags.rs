//! A workstream's flags (#624): labelled flags on a pole up its house's
//! left side, one per entry, for a framework with more to say per house
//! than one status. The page draws them (`village/flagpole.js`); this is
//! the protocol's shape and the state words it accepts.

use serde::{Deserialize, Serialize};

use super::framework::AgentState;

/// One flag: `label` is what it says (the house shows four characters of
/// it), `color` a `#rgb` or `#rrggbb` the page falls back from.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct Flag {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub label: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    #[serde(default)]
    pub state: FlagState,
}

/// How a flag flies: `running` (raised and moving), `waiting` (drooping
/// under a mark) or `still` (nothing running). The agent-state words are
/// accepted too: working ones run, waiting ones wait, the rest are still.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(from = "String", into = "String")]
pub enum FlagState {
    Running,
    Waiting,
    #[default]
    Still,
}

impl From<String> for FlagState {
    fn from(s: String) -> Self {
        match s.trim().to_ascii_lowercase().as_str() {
            "running" => Self::Running,
            "waiting" => Self::Waiting,
            "still" | "" => Self::Still,
            _ => match AgentState::from(s) {
                AgentState::Working | AgentState::Starting => Self::Running,
                AgentState::Waiting => Self::Waiting,
                _ => Self::Still,
            },
        }
    }
}

impl From<FlagState> for String {
    fn from(s: FlagState) -> String {
        match s {
            FlagState::Running => "running",
            FlagState::Waiting => "waiting",
            FlagState::Still => "still",
        }
        .to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn flag_states_take_their_own_words_and_the_agent_state_words() {
        let st = |w: &str| FlagState::from(w.to_string());
        assert_eq!(st("running"), FlagState::Running);
        assert_eq!(st("WAITING"), FlagState::Waiting);
        assert_eq!(st("still"), FlagState::Still);
        assert_eq!(st(""), FlagState::Still);
        assert_eq!(st("working"), FlagState::Running);
        assert_eq!(st("blocked"), FlagState::Waiting);
        assert_eq!(st("idle"), FlagState::Still);
        assert_eq!(st("done"), FlagState::Still);
        assert_eq!(st("nonsense"), FlagState::Still);
    }

    #[test]
    fn a_flag_round_trips_and_defaults_to_still() {
        let f: Flag = serde_json::from_str(r##"{"id":"ci","label":"build","color":"#3878e0"}"##).unwrap();
        assert_eq!(f.state, FlagState::Still);
        let back = serde_json::to_value(&f).unwrap();
        assert_eq!(back, serde_json::json!({"id": "ci", "label": "build", "color": "#3878e0", "state": "still"}));
        let g: Flag = serde_json::from_value(back).unwrap();
        assert_eq!(g, f);
    }
}
