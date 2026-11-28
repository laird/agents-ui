# Theme (#601)

The screensaver opens in the same theme the village page would: the
seasonal theme while its window is open (North Pole from December 1 to
January 6, local date), otherwise Medieval. (Its kiosk windows have browser
profiles of their own, with no Style menu, so a theme picked in your own
browser does not carry over.)

`--theme ID` at install (`"theme": "northpole"` in `screensaver.json`) pins
one instead, all year round. The page reads it as `theme=` in its query, the
same `?theme=` any village link takes. An id the page doesn't know is
ignored, and the page falls back to its usual choice.

Option: `--theme` (`options/theme.sh`).
