'use client';
import { useVisualController } from '../hooks/useVisualController';
const load0 = () => import('../animation/heroScreen');
export default function HeroScreenMotion() {
  useVisualController(load0);
  return null;
}
