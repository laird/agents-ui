//! Tallies (#626): a report's counts with a list behind each, `{id, label,
//! count, list_url}`. One sign by the road where it comes into the village
//! shows a line per tally (`village/tallysign.js`); a click on a line has
//! the browser fetch `list_url` and shows its rows in a dialog. The server
//! never fetches it: a report's URLs are the adapter's, and fetching them
//! here would let any report make this server call any address.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct Tally {
    pub id: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub label: String,
    #[serde(default)]
    pub count: u64,
    /// Where the rows are listed: JSON, a list of `{id, name, state, phase,
    /// last_activity, url}` (or `{"rows": [...]}`). Fetched by the browser,
    /// so it must be this server's origin or answer with CORS headers.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub list_url: Option<String>,
}

/// The tallies worth a line on the sign: those with an id.
pub fn shown(tallies: &[Tally]) -> Vec<Tally> {
    tallies.iter().filter(|t| !t.id.trim().is_empty()).cloned().collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_tally_round_trips_and_one_without_an_id_is_left_off() {
        let t: Vec<Tally> = serde_json::from_str(r#"[{"id":"open","label":"Open","count":12,"list_url":"/x/open"},{"id":"","count":3}]"#).unwrap();
        assert_eq!(shown(&t), vec![Tally { id: "open".into(), label: "Open".into(), count: 12, list_url: Some("/x/open".into()) }]);
        let back = serde_json::to_value(&t[0]).unwrap();
        assert_eq!(back, serde_json::json!({"id": "open", "label": "Open", "count": 12, "list_url": "/x/open"}));
    }
}
