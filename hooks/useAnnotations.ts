'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { type AnnotatedRow, annotationKey } from '@/lib/annotations';
import {
  getAnnotation,
  getAnnotationState,
  loadStoredAnnotations,
  subscribeAnnotations,
} from '@/lib/annotations-store';

const SERVER_STATE = getAnnotationState();

export function useAnnotations() {
  return useSyncExternalStore(subscribeAnnotations, getAnnotationState, () => SERVER_STATE);
}

export function useLoadAnnotations() {
  useEffect(() => {
    loadStoredAnnotations();
  }, []);
}

export function useAnnotation(item: AnnotatedRow) {
  const key = useMemo(() => annotationKey(item), [item]);
  return useSyncExternalStore(
    subscribeAnnotations,
    () => getAnnotation(key),
    () => undefined,
  );
}
