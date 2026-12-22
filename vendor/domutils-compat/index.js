// domutils <= 4.0.2 can be slowed down by hostile HTML (CVE-2026-145165, GHSA-42h4-gpjh-8xhf
// and four related advisories). The fix is only in 4.1.x, and cheerio 1.2.0 still asks for 3.x.
// This package IS domutils 4.1.2; it only adds back the names that 4.x dropped and that
// cheerio, cheerio-select, css-select 5 and htmlparser2 10 import. No code of 3.x is installed.
// Remove it once cheerio depends on domutils >= 4.1.0.
export * from 'domutils-upstream';
export { isTag, isCDATA, isText, isComment, isDocument, hasChildren } from 'domhandler';

/** Dropped in 4.x: the first direct child that passes the test. */
export function findOneChild(test, nodes) {
  return nodes.find(test);
}
