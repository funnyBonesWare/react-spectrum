/*
 * Copyright 2026 Adobe. All rights reserved.
 * This file is licensed to you under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License. You may obtain a copy
 * of the License at http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
 * OF ANY KIND, either express or implied. See the License for the specific language
 * governing permissions and limitations under the License.
 */

// JSDOM does not support inert, and support is checked when ariaHideOutside loads,
// so this must be defined before the components are required.
let originalFocus = HTMLElement.prototype.focus;
Object.defineProperty(HTMLElement.prototype, 'inert', {
  configurable: true,
  get() {
    return this.hasAttribute('inert');
  },
  set(value) {
    this.toggleAttribute('inert', value);
  }
});
HTMLElement.prototype.focus = function (...args) {
  // Browsers ignore focus() inside inert content.
  if (!this.closest('[inert]')) {
    originalFocus.apply(this, args);
  }
};

const React = require('react');
const {act, pointerMap, render} = require('@react-spectrum/test-utils-internal');
const {Button} = require('../src/Button');
const {Dialog, DialogTrigger} = require('../src/Dialog');
const {Modal, ModalOverlay} = require('../src/Modal');
const {Popover} = require('../src/Popover');
const {UNSAFE_PortalProvider} = require('react-aria/PortalProvider');
const userEvent = require('@testing-library/user-event').default;

describe('Modal with inert', () => {
  beforeAll(() => {
    jest.useFakeTimers();
  });

  afterAll(() => {
    delete HTMLElement.prototype.inert;
    HTMLElement.prototype.focus = originalFocus;
  });

  it('focuses a dialog opened from a popover into a separate container', async () => {
    let user = userEvent.setup({delay: null, pointerMap});
    let layer = document.createElement('div');
    document.body.appendChild(layer);

    let {getByRole} = render(
      <DialogTrigger>
        <Button>Open popover</Button>
        <Popover>
          <Dialog aria-label="Settings">
            <DialogTrigger>
              <Button>Delete</Button>
              <UNSAFE_PortalProvider getContainer={() => layer}>
                <ModalOverlay>
                  <Modal>
                    <Dialog aria-label="Confirm">Are you sure?</Dialog>
                  </Modal>
                </ModalOverlay>
              </UNSAFE_PortalProvider>
            </DialogTrigger>
          </Dialog>
        </Popover>
      </DialogTrigger>
    );

    await user.click(getByRole('button', {name: 'Open popover'}));
    act(() => jest.runAllTimers());
    expect(layer).toHaveAttribute('inert');

    // Focus must move as the dialog opens, without waiting for a retry.
    await user.click(getByRole('button', {name: 'Delete'}));
    expect(layer).not.toHaveAttribute('inert');
    expect(document.activeElement).toBe(getByRole('dialog', {name: 'Confirm'}));

    act(() => jest.runAllTimers());
    await user.keyboard('{Escape}');
    act(() => jest.runAllTimers());
    expect(layer).toHaveAttribute('inert');

    await user.keyboard('{Escape}');
    act(() => jest.runAllTimers());
    expect(layer).not.toHaveAttribute('inert');
    layer.remove();
  });
});
