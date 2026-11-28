# --theme ID: the village's theme on the screensaver (#601), e.g. northpole.
# Empty (the default) follows the page: the season's theme in its window
# (North Pole from Dec 1 to Jan 6), else the one picked on this machine.
# The page reads it as `theme=` (data.js); an id it doesn't know is ignored.
saver_option theme --theme "" string '^([a-z][a-z0-9-]*)?$' ID \
  "the village's theme, e.g. northpole (default: the season's, else the one picked)" \
  "--theme takes a theme id like northpole"
