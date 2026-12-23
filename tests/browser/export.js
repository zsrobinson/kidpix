// Export asks for a name and format first. This takes what it offers.
export const confirmExport = page => page.locator('dialog[open]:has(.export-form)').getByRole('button', { name: 'Export', exact: true }).click();
