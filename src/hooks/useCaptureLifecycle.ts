import { useEffect } from 'react';
import { AppState } from 'react-native';
import { AudioCaptureService } from '@/audio/AudioCaptureService';

export function useCaptureLifecycle(service: AudioCaptureService) {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') void service.stop('interrupted');
    });
    return () => { subscription.remove(); void service.stop('off'); };
  }, [service]);
}
