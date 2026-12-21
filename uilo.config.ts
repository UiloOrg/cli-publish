import { defineUiloConfig } from '@uilo/config/docs';
import { cli } from '@uilo/config/rules';

export default defineUiloConfig({
  rules: cli,
  cli: {
    i18n: {
      source: 'zh-CN',
      default: 'en-US',
      locales: ['zh-CN', 'en-US'],
      dir: 'locales',
    },
  },
  docs: {
    package: {
      title: { 'zh-CN': '发布工具', 'en-US': 'Release CLI' },
      summary: {
        'zh-CN': '按版本规则生成变更日志、构建、发布包并打标签与提交。',
        'en-US':
          'Runs the release flow: changelog, build, publish, tags and commits according to version rules.',
      },
      whenToUse: {
        'zh-CN': '需要发布 @uilo 包并同步版本、标签和变更记录时使用。',
        'en-US': 'Use when releasing an @uilo package with version, tag and changelog updates.',
      },
      kind: 'cli',
      name: '@uilo/cli-publish',
      slug: 'cli-publish',
      siteId: 'cli',
      sitePath: 'cli/cli-publish',
      category: { 'zh-CN': '命令行', 'en-US': 'CLI' },
    },
  },
});
