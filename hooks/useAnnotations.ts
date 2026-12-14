'use client';

import { useEffect, useSyncExternalStore } from 'react';
import type { AnnotatedRow } from '@/lib/annotations';
import {
  findAnnotation,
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
  return useSyncExternalStore(
    subscribeAnnotations,
    () => findAnnotation(item),
    () => undefined,
  );
}
