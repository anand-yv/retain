import { expect, test, type Browser, type Page } from '@playwright/test'

const email = `e2e-${Date.now()}@example.com`

async function signIn(page: Page, address: string) {
  await page.goto('/revise')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByLabel('Email address').fill(address)
  await page.getByRole('button', { name: 'Send verification code' }).click()
  await expect(page.getByText('Dev inbox')).toBeVisible()
  await page.getByRole('button', { name: 'Use this code' }).click()
  await expect(page).toHaveURL(/localhost:\d+\/$/)
  // Every new browser sees the first-run tour once.
  await page.getByRole('button', { name: 'Skip tour' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
}

test.describe.serial('Retain end to end', () => {
  let browser: Browser
  let page: Page

  test.beforeAll(async ({ browser: b }) => {
    browser = b
    page = await (await b.newContext()).newPage()
  })

  test('redirects anonymous users to login and signs in with the dev inbox code', async () => {
    await signIn(page, email)
    await expect(page.getByRole('heading', { name: 'Welcome to Retain' })).toBeVisible()
  })

  test('the guide stays dismissed after a reload', async () => {
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Welcome to Retain' })).toBeVisible()
    await expect(page.getByRole('dialog')).toBeHidden()
  })

  test('the tour highlights real controls and can be replayed', async () => {
    await page.getByRole('link', { name: 'Settings' }).first().click()
    await page.getByRole('button', { name: 'Show the tour' }).click()
    await page.getByRole('button', { name: 'Show me around' }).click()
    await page.getByRole('button', { name: 'Next' }).click()
    await page.getByRole('button', { name: 'Click Topics to open it' }).click()
    await expect(page).toHaveURL(/\/topics$/)
    await expect(page.getByRole('dialog', { name: 'Revise' })).toBeVisible()
    await page.getByRole('button', { name: 'Skip tour' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page).toHaveURL(/localhost:\d+\/$/)
  })

  test('shows the landing page to signed-out visitors', async ({ browser }) => {
    const p = await (await browser.newContext()).newPage()
    await p.goto('/')
    await expect(p.getByRole('heading', { level: 1 })).toContainText('Retain forever')
    await p.getByRole('link', { name: 'Get started' }).first().click()
    await expect(p).toHaveURL(/\/login$/)
  })

  test('rejects a wrong code', async ({ browser }) => {
    const p = await (await browser.newContext()).newPage()
    await p.goto('/login')
    await p.getByLabel('Email address').fill(`wrong-${Date.now()}@example.com`)
    await p.getByRole('button', { name: 'Send verification code' }).click()
    await p.getByLabel('Verification code').fill('000000')
    await p.getByRole('button', { name: 'Verify and continue' }).click()
    await expect(p.getByRole('alert')).toContainText(/isn't right|expired/)
  })

  test('creates a subject and a topic from the quick-add dialog', async () => {
    await page.getByRole('button', { name: 'Add a topic' }).click()
    await page.getByLabel('Title').fill('Photosynthesis')
    await page.getByLabel('Description').fill('How do plants make food?')
    await page.getByLabel('Answer').fill('Light reactions, then the Calvin cycle.')
    await page.getByRole('button', { name: 'New subject' }).click()
    await page.getByLabel('Name').fill('Biology')
    await page.getByRole('button', { name: 'Create subject' }).click()
    await expect(page.getByRole('dialog', { name: 'New subject' })).toBeHidden()
    await page.getByLabel('Tags', { exact: true }).fill('plants')
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: 'Add topic' }).click()
    await expect(page.getByText('Topic added')).toBeVisible()
  })

  test('topic appears in the tree and has a timeline', async () => {
    await page.getByRole('link', { name: 'Topics' }).first().click()
    await expect(page.getByRole('heading', { name: 'Topics', exact: true })).toBeVisible()
    await page.getByRole('link', { name: /Photosynthesis/ }).click()
    await expect(page.getByRole('heading', { name: 'Photosynthesis' })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Revision timeline' })).toContainText('Next revision')
    await expect(page.getByText('Light reactions, then the Calvin cycle.')).toBeVisible()
  })

  test('revision shows the description first and the answer only after reveal', async () => {
    const id = page.url().split('/topics/')[1]
    await page.goto(`/revise?topic=${id}`)
    await expect(page.getByText('How do plants make food?')).toBeVisible()
    await expect(page.getByText('Light reactions, then the Calvin cycle.')).toBeHidden()
    await page.getByRole('button', { name: /Show answer/ }).click()
    await expect(page.getByText('Light reactions, then the Calvin cycle.')).toBeVisible()
  })

  test('sample data fills the dashboard and a revision session works with the keyboard', async () => {
    await page.getByRole('link', { name: 'Settings' }).first().click()
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Load samples' }).click()
    await expect(page.getByText('Sample data loaded')).toBeVisible()
    await page.getByRole('link', { name: 'Home' }).first().click()
    await expect(page.getByRole('grid', { name: /Learning activity/ })).toBeVisible()
    await expect(page.getByText('Subject progress')).toBeVisible()

    await page.goto('/revise')
    const before = await page.getByText(/Topic \d+ of \d+/).textContent()
    await page.keyboard.press('Space')
    await expect(page.getByText('How well did you remember it?')).toBeVisible()
    await page.keyboard.press('3')
    await expect(page.getByText(/Topic \d+ of \d+/)).not.toHaveText(before ?? '')
  })

  test('calendar day panel lets you plan the day', async () => {
    await page.goto('/calendar')
    await page.getByRole('button', { name: /: \d+ items/ }).first().click()
    await page.getByLabel('Add a plan').fill('Read chapter 4')
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByText('Read chapter 4')).toBeVisible()
  })

  test('insights page renders charts', async () => {
    await page.goto('/analytics')
    await expect(page.getByRole('heading', { name: 'Insights' })).toBeVisible()
    await expect(page.getByRole('img', { name: /Recall quality by week/ })).toBeVisible()
  })

  test('theme toggles to dark and persists across reload', async () => {
    await page.goto('/')
    const html = page.locator('html')
    // The toggle cycles system → light → dark; click once per step and wait for each to apply.
    const toggle = page.getByRole('button', { name: /^Theme:/ })
    await toggle.click()
    await expect(toggle).toHaveAccessibleName(/Theme: light/)
    await toggle.click()
    await expect(toggle).toHaveAccessibleName(/Theme: dark/)
    await expect(html).toHaveClass(/dark/)
    await page.reload()
    await expect(html).toHaveClass(/dark/)
  })

  test('data syncs to a second device signed in as the same user', async () => {
    const other = await (await browser.newContext()).newPage()
    await signIn(other, email)
    await other.goto('/topics')
    await expect(other.getByRole('link', { name: 'Photosynthesis #plants', exact: true })).toBeVisible({ timeout: 20_000 })
  })

  test('mobile layout shows the bottom tab bar', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } })
    const p = await ctx.newPage()
    await signIn(p, `mobile-${Date.now()}@example.com`)
    await expect(p.getByRole('navigation', { name: 'Primary' }).last()).toBeVisible()
  })
})
