import { permanentRedirect } from 'next/navigation';

/** The academic portfolio now lives on the About page. */
export default function ResearchPage() {
  permanentRedirect('/about#education');
}
