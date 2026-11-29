// The application's entry: for now one screen, the site lookup. The detour workbench and the incident log are the
// single-file pages, linked from the header.
import {mountSite} from "./screens/site.js";

mountSite(document.getElementById("screen"));
