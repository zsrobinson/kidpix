// The title is only shown on the page; Save As and opening a picture change it.
// Tests that just need a named, changed picture set it the way those do.
export const setTitle = (page, name) => page.locator('#picture-title').evaluate((title, name) => {
  title.value = name;
  title.dispatchEvent(new Event('input'));
}, name);
