import assert from 'node:assert/strict'

/** Move in short legs using the keyboard equivalent of clicking the visible road ahead. */
export async function walkCountry(page, id, confirm) {
  const here = page.locator('[data-story-scene="' + id + '"]')
  const pos = page.locator('.field-steps')
  assert.equal(await here.count(), 0, 'a click at a boundary must not transfer the player')
  for (let j = 0; j < 20; j++) {
    const step = page.locator('[data-toward="' + id + '"]')
    await step.waitFor({ state: 'attached', timeout: 5000 })
    const previous = await pos.getAttribute('data-position')
    await step.press('Enter')
    if (confirm) {
      await page.waitForFunction(
        (before) =>
          document.querySelector('.field-steps')?.dataset.position !== before ||
          document.querySelector('.cart-choice[open]'),
        previous,
      )
      const prompt = page.locator('.cart-choice[open]')
      if (await prompt.count()) await confirm(prompt)
    }
    await page.waitForFunction(
      (before) => document.querySelector('.field-steps')?.dataset.position !== before,
      previous,
      { timeout: 4500 },
    )
    const current = await pos.getAttribute('data-position')
    assert.ok(
      Math.abs((previous % 208) - (current % 208)) +
        Math.abs(Math.floor(previous / 208) - Math.floor(current / 208)) <=
        13,
    )
    if (await here.count()) return
  }
  assert.fail('unreachable: ' + id)
}
