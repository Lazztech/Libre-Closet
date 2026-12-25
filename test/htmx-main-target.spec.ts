import { test, expect } from '@playwright/test';

test('auth login error swaps main without nesting', async ({ page }) => {
  await page.goto('/auth/login');
  await page.locator('input[name="email"]').fill('nobody@example.com');
  await page.locator('input[name="password"]').fill('WrongPassword123!');
  await page.locator('button[type="submit"]').click();
  await expect(page.locator('[role="alert"]')).toBeVisible();
  await expect(page.locator('main main')).toHaveCount(0);
  await expect(page.locator('main')).toHaveCount(1);
});

test('hx-boost keeps swapping body so dock state updates', async ({ page }) => {
  const email = `main-target-${Date.now()}@example.com`;
  const password = 'Password123!';
  await page.request.post('/auth/register', {
    form: { email, password, confirmPassword: password },
  });

  await page.goto('/wardrobe');
  const dockLink = page.locator('.dock a[href="/outfits"]');
  await expect(dockLink).toHaveAttribute('hx-target', 'body');
  await dockLink.click();
  await expect(page).toHaveURL(/\/outfits$/);
  await expect(page.locator('.dock')).toHaveCount(1);
  await expect(page.locator('.dock a[href="/outfits"]')).toHaveClass(
    /dock-active/,
  );
});

test('outfit row ajax partial still swaps', async ({ page }) => {
  const email = `main-target-row-${Date.now()}@example.com`;
  const password = 'Password123!';
  await page.request.post('/auth/register', {
    form: { email, password, confirmPassword: password },
  });
  await page.request.post('/wardrobe', {
    form: { name: 'Test Shirt', category: 'shirt' },
  });

  await page.goto('/outfits/new');
  const rows = page.locator('.outfit-row');
  const initialCount = await rows.count();
  if (initialCount === 0) {
    // no rows yet, add one through the UI
    await page.locator('#add-row-input').fill('shirt');
    await page.locator('button:has-text("Add")').click();
    await expect(rows).toHaveCount(1);
  } else {
    const first = rows.first();
    const category = await first.getAttribute('data-category');
    await page.locator('#add-row-input').fill(category!);
    await page.locator('button:has-text("Add")').click();
    await expect(rows).toHaveCount(initialCount + 1);
  }
  await expect(page.locator('.outfit-row').first()).toBeVisible();
});

test('successful HTMX login responds with HX-Redirect to profile', async ({
  page,
}) => {
  const email = `login-redirect-${Date.now()}@example.com`;
  const password = 'Password123!';
  await page.request.post('/auth/register', {
    form: { email, password, confirmPassword: password },
  });

  const response = await page.request.post('/auth/login', {
    headers: { 'hx-request': 'true' },
    form: { email, password },
  });

  expect(response.status()).toBe(200);
  expect(response.headers()['hx-redirect']).toBe('/auth/profile');
});

test('register validation inherits global main target without nesting', async ({
  page,
}) => {
  await page.goto('/auth/register');
  await page.locator('input[name="email"]').fill('not-an-email');
  await page.locator('input[name="password"]').fill('short');
  await page.locator('input[name="confirmPassword"]').fill('different');
  await page.locator('input[name="confirmPassword"]').blur();
  await expect(page.locator('main p.text-error').first()).toBeVisible();
  await expect(page.locator('main main')).toHaveCount(0);
  await expect(page.locator('main')).toHaveCount(1);
});
