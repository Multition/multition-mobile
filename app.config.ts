import type { ConfigContext, ExpoConfig } from 'expo/config';

export default function configureApp({ config }: ConfigContext): Partial<ExpoConfig> {
  const organization = process.env.SENTRY_ORG;
  const project = process.env.SENTRY_PROJECT;

  if (!organization || !project) return config;

  return {
    ...config,
    plugins: [...(config.plugins ?? []), ['@sentry/react-native/expo', { organization, project }]],
  };
}
