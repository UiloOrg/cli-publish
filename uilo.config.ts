import { defineUiloConfig } from '@uilo/config/docs';

export default defineUiloConfig({
  docs: {
    package: {
      kind: 'cli',
      name: '@uilo/cli-publish',
      slug: 'cli-publish',
      siteId: 'cli',
      sitePath: 'cli/cli-publish',
      category: { 'zh-CN': '命令行', 'en-US': 'CLI' },
    },
  },
});
