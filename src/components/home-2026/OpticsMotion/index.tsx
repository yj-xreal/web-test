'use client';
import { useVisualController } from '../hooks/useVisualController';
const load0 = () => import('../animation/opticPanorama');
export default function OpticsMotion() {
  useVisualController(load0, '#optics');
  return null;
}
