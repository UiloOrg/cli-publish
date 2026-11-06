import { describe, expect, it, vi } from 'vitest';

import { publishApp } from '../src/index';

describe('publishApp', () => {
  it('执行并输出日志', async () => {
    const log = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    await publishApp();
    expect(log).toHaveBeenCalledWith('[uilo] publish');
    log.mockRestore();
  });
});
