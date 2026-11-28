/* The village page. Each module registers what it draws, what its objects
 * are and its labels (registry.js); this only loads them and starts the
 * page. The themes come first: themes.js, which build.rs writes (#604),
 * imports every themes/<id>/index.js in the order the Style picker lists
 * them, so this names no theme. Then layout.js. modules.js, which build.rs
 * writes too (#520), then imports
 * every other module, sorted by path, so adding a module edits no shared
 * file. Each module runs after its own imports, and where modules register
 * into one list they say where in it (`order`), so nothing else depends on
 * the order they load in. */
import './themes.js';
import './layout.js';
import './modules.js';
import { start } from './data.js';

start();
