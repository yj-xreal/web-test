'use client';
import { useVisualController } from '../hooks/useVisualController';
const load0 = () => import('../animation/auraportalController');
export default function AuraPortalMotion() {
  useVisualController(load0, '#aura');
  return null;
}
