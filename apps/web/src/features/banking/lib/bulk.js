/**
 * Run an async action over a selection, one at a time.
 *
 * Sequential rather than Promise.all: these are write endpoints that post
 * journals, and firing 50 concurrent requests at the API would both spike the
 * DB and make partial failures impossible to reason about. Nothing throws — the
 * caller gets a count of successes and the individual failures, so the UI can
 * report "9 done · 3 failed" honestly instead of a blanket error.
 */
export async function runSequential(items, fn) {
  const failed = [];
  let ok = 0;
  for (const item of items) {
    try {
      await fn(item);
      ok += 1;
    } catch (err) {
      failed.push({ item, err });
    }
  }
  return { ok, failed };
}
