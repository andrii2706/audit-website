// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import JsonLd from '@/components/JsonLd';

describe('<JsonLd>', () => {
  it('renders the data as a JSON-LD script, with "<" escaped so it cannot close the tag', () => {
    const { container } = render(<JsonLd data={{ '@type': 'Organization', name: '</script><b>x' }} />);
    const script = container.querySelector('script[type="application/ld+json"]')!;
    expect(script.innerHTML).toBe('{"@type":"Organization","name":"\\u003c/script>\\u003cb>x"}');
    expect(JSON.parse(script.innerHTML)).toEqual({ '@type': 'Organization', name: '</script><b>x' });
  });
  it('renders nothing without data', () => {
    expect(render(<JsonLd data={null} />).container.innerHTML).toBe('');
  });
});
