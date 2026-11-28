import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  Timeline: undefined;
  Friends: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  SchoolSelect: undefined;
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  EventDetail: { eventId: string };
  Admin: undefined;
};
