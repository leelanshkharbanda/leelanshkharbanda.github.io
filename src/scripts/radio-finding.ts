import {
  defaultFindingValue,
  findingAnchor,
  readFindingParameter,
  syncFindingUrl,
} from '../lib/finding-url';
import { registerRouteLifecycle } from './motion-lifecycle';

type RadioFinding = 'branch' | 'policy';
/** Progressive enhancement only: native radios and CSS continue to work without this script. */
export function initRadioFinding(key: RadioFinding, name: string): void {
  registerRouteLifecycle((signal) => {
    const panel = document.getElementById(findingAnchor(key));
    if (!panel) return;
    const inputs = [
      ...panel.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${name}"]`),
    ];
    const selected =
      readFindingParameter(new URLSearchParams(window.location.search), key) ??
      defaultFindingValue(key);
    const initial = inputs.find((input) => input.value === selected);
    if (initial) initial.checked = true;

    panel.addEventListener(
      'change',
      (event) => {
        const input = event.target;
        if (input instanceof HTMLInputElement && inputs.includes(input) && input.checked) {
          syncFindingUrl({ [key]: input.value });
        }
      },
      { signal },
    );
  });
}
