import { expect, test } from '@playwright/test'

test('renders the development foundation', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('一次可靠上线')
  await expect(page.getByText('首条链路已经接通')).toBeVisible()
})
