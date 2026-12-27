import type { ReactElement } from 'react';
import { Platform } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

export function EdgeBackGesture({ onBack, children }: {
  onBack?: () => void;
  children: ReactElement;
}) {
  if (Platform.OS !== 'ios') return children;

  const swipe = Gesture.Pan()
    .enabled(Boolean(onBack))
    .hitSlop({ left: 0, width: 22 })
    .maxPointers(1)
    .activeOffsetX(10)
    .failOffsetX(-12)
    .failOffsetY([-14, 14])
    .runOnJS(true)
    .onEnd(({ translationX, translationY }, completed) => {
      if (completed && translationX >= 56 && Math.abs(translationY) <= translationX / 2) {
        onBack?.();
      }
    });

  return <GestureDetector gesture={swipe}>{children}</GestureDetector>;
}
