/** Extra `data-…` attributes the caller puts on a link or a button of a shared part: the site's analytics
 *  (`data-track`). The chat's page passes none. */
export type DataAttributes = { [name: `data-${string}`]: string | number | boolean | undefined };
