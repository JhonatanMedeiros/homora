import { Component, createRef, type ReactNode } from 'react';

/**
 * Keeps keyboard focus where it was when a refresh reorders the items inside: moving a focused
 * element in the document takes focus away from it.
 */
export class KeepFocus extends Component<{ children: ReactNode }> {
  private readonly root = createRef<HTMLDivElement>();

  override getSnapshotBeforeUpdate() {
    const active = document.activeElement;
    return active instanceof HTMLElement && this.root.current?.contains(active) ? active : null;
  }

  override componentDidUpdate(_props: unknown, _state: unknown, focused: HTMLElement | null) {
    if (focused?.isConnected && document.activeElement !== focused)
      focused.focus({ preventScroll: true });
  }

  override render() {
    return (
      <div ref={this.root} className="contents">
        {this.props.children}
      </div>
    );
  }
}
