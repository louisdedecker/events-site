// The app's version, shown in the footer (task 00019). It comes from package.json, so bumping "version" there
// (e.g. `npm version minor`) is all it takes. Imported by server code only: package.json is not sent to the browser.
import pkg from "../../package.json";

export const APP_VERSION: string = pkg.version;
