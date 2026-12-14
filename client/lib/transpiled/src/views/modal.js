define("views/modal", ["exports", "view", "di", "helpers/site/modal-bar-provider", "helpers/site/shortcut-manager", "jquery", "ui", "utils"], function (_exports, _view, _di, _modalBarProvider, _shortcutManager, _jquery, _ui, _utils) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _view = _interopRequireDefault(_view);
  _modalBarProvider = _interopRequireDefault(_modalBarProvider);
  _shortcutManager = _interopRequireDefault(_shortcutManager);
  _jquery = _interopRequireDefault(_jquery);
  _ui = _interopRequireDefault(_ui);
  _utils = _interopRequireDefault(_utils);
  var _View, _staticBlock;
  let _init_modalBarProvider, _init_extra_modalBarProvider, _init_shortcutManager, _init_extra_shortcutManager;
  /************************************************************************
   * This file is part of EspoCRM.
   *
   * EspoCRM – Open Source CRM application.
   * Copyright (C) 2014-2026 EspoCRM, Inc.
   * Website: https://www.espocrm.com
   *
   * This program is free software: you can redistribute it and/or modify
   * it under the terms of the GNU Affero General Public License as published by
   * the Free Software Foundation, either version 3 of the License, or
   * (at your option) any later version.
   *
   * This program is distributed in the hope that it will be useful,
   * but WITHOUT ANY WARRANTY; without even the implied warranty of
   * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
   * GNU Affero General Public License for more details.
   *
   * You should have received a copy of the GNU Affero General Public License
   * along with this program. If not, see <https://www.gnu.org/licenses/>.
   *
   * The interactive user interfaces in modified source and object code versions
   * of this program must display Appropriate Legal Notices, as required under
   * Section 5 of the GNU Affero General Public License version 3.
   *
   * In accordance with Section 7(b) of the GNU Affero General Public License version 3,
   * these Appropriate Legal Notices must retain the display of the "EspoCRM" word.
   ************************************************************************/
  /** @module views/modal */
  function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
  function _applyDecs(n, o, i, a, c, u) { var s, f, l, p, d, m, h, v = Symbol.metadata || Symbol.for("Symbol.metadata"), g = Object.defineProperty, y = Object.create, b = [y(null), y(null)], w = o.length; function D(e, t, r) { return function (o, i) { t && (i = o, o = n); for (var a = 0; a < e.length; a++) i = e[a].apply(o, r ? [i] : []); return r ? i : o; }; } function j(e, t, r, n) { if ("function" != typeof e && (n || void 0 !== e)) throw new TypeError(t + " must " + (r || "be") + " a function" + (n ? "" : " or undefined")); return e; } function applyDec(e, r, n, o, i, a, c, u, l, p, d) { function m(e) { if (!d(e)) throw new TypeError("Attempted to access private element on non-instance"); } var h = [].concat(r[0]), v = r[3], y = !c, w = 1 === i, E = 3 === i, O = 4 === i, S = 2 === i; function T(t, r, n) { return function (o, i) { return r && (i = o, o = e), n && n(o), z[t].call(o, i); }; } if (!y) { var z = {}, A = [], I = E ? "get" : O || w ? "set" : "value"; if (l ? (p || w ? z = { get: _setFunctionName(function () { return v(this); }, o, "get"), set: function (e) { r[4](this, e); } } : z[I] = v, p || _setFunctionName(z[I], o, S ? "" : I)) : p || (z = Object.getOwnPropertyDescriptor(e, o)), !p && !l) { if ((f = b[+u][o]) && 7 !== (f ^ i)) throw Error("Decorating two elements with the same name (" + z[I].name + ") is not supported yet"); b[+u][o] = i < 3 ? 1 : i; } } for (var P = e, k = h.length - 1; k >= 0; k -= n ? 2 : 1) { var x = j(h[k], "A decorator", "be", !0), F = n ? h[k - 1] : void 0, H = {}, K = { kind: ["field", "accessor", "method", "getter", "setter", "class"][i], name: o, metadata: s, addInitializer: function (e, t) { if (e.v) throw new TypeError("attempted to call addInitializer after decoration was finished"); j(t, "An initializer", "be", !0), a.push(t); }.bind(null, H) }; if (y) f = x.call(F, P, K), H.v = 1, j(f, "class decorators", "return") && (P = f);else if (K.static = u, K.private = l, f = K.access = { has: l ? d.bind() : function (e) { return o in e; } }, O || (f.get = l ? S ? function (e) { return m(e), z.value; } : T("get", 0, m) : function (e) { return e[o]; }), S || E || (f.set = l ? T("set", 0, m) : function (e, t) { e[o] = t; }), P = x.call(F, w ? { get: z.get, set: z.set } : z[I], K), H.v = 1, w) { if ("object" == typeof P && P) (f = j(P.get, "accessor.get")) && (z.get = f), (f = j(P.set, "accessor.set")) && (z.set = f), (f = j(P.init, "accessor.init")) && A.unshift(f);else if (void 0 !== P) throw new TypeError("accessor decorators must return an object with get, set, or init properties or undefined"); } else j(P, (p ? "field" : "method") + " decorators", "return") && (p ? A.unshift(P) : z[I] = P); } return i < 2 && c.push(D(A, u, 1), D(a, u, 0)), p || y || (l ? w ? c.splice(-1, 0, T("get", u), T("set", u)) : c.push(S ? z[I] : j.call.bind(z[I])) : g(e, o, z)), P; } function E(e) { return g(e, v, { configurable: !0, enumerable: !0, value: s }); } return void 0 !== u && (s = u[v]), s = y(null == s ? null : s), d = [], m = function (e) { e && d.push(D(e)); }, h = function (t, o) { for (var a = 0; a < i.length; a++) { var u = i[a], s = u[1], f = 7 & s; if ((8 & s) == t && !f == o) { var m = u[2], h = !!u[3], v = 16 & s; applyDec(t ? n : n.prototype, u, v, h ? "#" + m : _toPropertyKey(m), f, f < 2 ? [] : t ? p = p || [] : l = l || [], d, !!t, h, o, t && h ? function (t) { return _checkInRHS(t) === n; } : c); } } }, h(8, 0), h(0, 0), h(8, 1), h(0, 1), m(l), m(p), f = d, w || E(n), { e: f, get c() { var e = []; return w && [E(n = applyDec(n, [o], a, n.name, 5, e)), D(e, 1)]; } }; }
  function _toPropertyKey(r) { var o = _toPrimitive(r, "string"); return "symbol" == typeof o ? o : o + ""; }
  function _toPrimitive(t, e) { if ("object" != typeof t || !t) return t; var r; if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) { var i = r.call(t, e || "default"); if ("object" != typeof i) return i; throw new TypeError("@@toPrimitive must return a primitive value."); } return ("string" === e ? String : Number)(t); }
  function _setFunctionName(e, t, n) { "symbol" == typeof t && (t = void 0 !== (t = t.description) ? "[" + t + "]" : ""); try { Object.defineProperty(e, "name", { configurable: !0, value: n ? n + " " + t : t }); } catch (e) {} return e; }
  function _checkInRHS(e) { if (Object(e) !== e) throw TypeError("right-hand side of 'in' should be an object, got " + (null !== e ? typeof e : "null")); return e; }
  const $ = _jquery.default;

  /**
   * A button or dropdown action item.
   */

  // noinspection JSUnusedGlobalSymbols

  /**
   * A base modal view. Can be extended or used directly.
   *
   * @see https://docs.espocrm.com/development/modal/
   */
  class ModalView extends (_View = _view.default) {
    modalBarProvider = _init_modalBarProvider(this);
    shortcutManager = (_init_extra_modalBarProvider(this), _init_shortcutManager(this));

    /**
     * A CSS name.
     */
    cssName = (_init_extra_shortcutManager(this), 'modal-dialog');

    /**
     * A class-name. Use `'dialog dialog-record'` for modals containing a record form.
     */
    className = 'dialog';

    /**
     * A header HTML. Beware of XSS.
     */
    headerHtml = null;

    /**
     * A header JQuery instance.
     * @deprecated
     * @todo Remove in 11.0.
     */

    /**
     * A header element.
     */

    /**
     * A header text.
     */
    headerText = null;

    /**
     * A dialog instance.
     */

    /**
     * A container selector.
     */
    containerSelector = '';

    /**
     * A scope name. Used when translating button labels.
     */
    scope = null;

    /**
     * A backdrop.
     */
    backdrop = 'static';

    /**
     * Buttons.
     */
    buttonList = [];

    /**
     * Dropdown action items.
     */
    dropdownItemList = [];

    /**
     * Not used.
     */
    fitHeight = false;

    /**
     * To disable fitting to a window height.
     */
    noFullHeight = false;

    /**
     * Disable the ability to close by pressing the `Esc` key.
     */
    escapeDisabled = false;

    /**
     * Is draggable.
     */
    isDraggable = false;

    /**
     * Is collapsable.
     */
    isCollapsible = false;

    /**
     * Is maximizable.
     *
     * @since 9.1.0
     */
    isMaximizable = false;

    /**
     * Is collapsed. Do not change value. Only for reading.
     *
     * @since 9.1.0
     */
    isCollapsed = false;

    /**
     * Body element.
     */

    /**
     * @internal
     */
    footerAtTheTop = null;

    /**
     * A shortcut-key => action map.
     */
    shortcutKeys = null;

    /**
     * Use a fixed header height.
     */
    fixedHeaderHeight = false;

    /**
     * Disable the close button.
     */
    noCloseButton = false;

    /**
     * Container element.
     *
     * @since 9.0.0
     */

    /**
     * Use a flexible header font size.
     */

    footerReRenderPromise = null;
    init() {
      this.addHandler('click', '.action', (e, target) => {
        _utils.default.handleAction(this, e, target);
      });
      const id = this.cssName + '-container-' + Math.floor(Math.random() * 10000 + 1).toString();
      this.containerSelector = '#' + id;
      this.headerHtml = this.options.headerHtml || this.headerHtml;
      this.headerElement = this.options.headerElement || this.headerElement;
      this.headerText = this.options.headerText || this.headerText;
      this.backdrop = this.options.backdrop || this.backdrop;
      this.setSelector(this.containerSelector);
      this.buttonList = this.options.buttonList || this.buttonList;
      this.dropdownItemList = this.options.dropdownItemList || this.dropdownItemList;
      this.buttonList = _utils.default.cloneDeep(this.buttonList);
      this.dropdownItemList = _utils.default.cloneDeep(this.dropdownItemList);
      if (this.shortcutKeys) {
        this.shortcutKeys = _utils.default.cloneDeep(this.shortcutKeys);
      }
      if (this.options.collapseDisabled) {
        this.isCollapsible = false;
      }
      this.on('render', () => {
        if (this.dialog) {
          this.dialog.close();
        }

        // Otherwise, re-render won't work.
        // @ts-ignore
        this.element = undefined;
        this.isCollapsed = false;
        $(this.containerSelector).remove();
        $('<div />').css('display', 'none').attr('id', id).addClass('modal-container').appendTo('body');
        let modalBodyDiffHeight = 92;
        if (this.getThemeManager().getParam('modalBodyDiffHeight') !== null) {
          modalBodyDiffHeight = this.getThemeManager().getParam('modalBodyDiffHeight');
        }
        let headerHtml = this.headerHtml;
        if (this.$header && this.$header.length) {
          headerHtml = this.$header.get(0)?.outerHTML;
        }
        if (this.headerElement) {
          headerHtml = this.headerElement.outerHTML;
        }
        if (this.headerText) {
          headerHtml = Handlebars.Utils.escapeExpression(this.headerText);
        }
        const footerAtTheTop = this.footerAtTheTop !== null ? this.footerAtTheTop : this.getThemeManager().getParam('modalFooterAtTheTop');
        this.dialog = new _ui.default.Dialog({
          backdrop: this.backdrop,
          header: headerHtml,
          container: this.containerSelector,
          body: '',
          buttonList: this.getDialogButtonList(),
          dropdownItemList: this.getDialogDropdownItemList(),
          keyboard: !this.escapeDisabled,
          fitHeight: this.fitHeight,
          draggable: this.isDraggable,
          className: this.className,
          bodyDiffHeight: modalBodyDiffHeight,
          footerAtTheTop: footerAtTheTop,
          fullHeight: !this.noFullHeight && this.getThemeManager().getParam('modalFullHeight'),
          screenWidthXs: this.getThemeManager().getParam('screenWidthXs'),
          fixedHeaderHeight: this.fixedHeaderHeight,
          closeButton: !this.noCloseButton,
          collapseButton: this.isCollapsible,
          maximizeButton: this.isMaximizable && !this.getHelper().isXsScreen(),
          onRemove: () => this.onDialogClose(),
          onBackdropClick: () => this.onBackdropClick(),
          onMaximize: () => this.onMaximize(),
          onMinimize: () => this.onMinimize()
        });
        this.containerElement = document.querySelector(this.containerSelector);
        this.setElement(this.containerSelector + ' .body');
        this.bodyElement = this.element;

        // @todo Review that the element is set back to the container afterwards.
        //     Force keeping set to the body?
      });
      this.on('after:render', () => {
        // Trick to delegate events for the whole modal.
        // @ts-ignore
        this.element = undefined;
        this.setElement(this.containerSelector);
        $(this.containerSelector).show();
        this.dialog.show();
        if (this.fixedHeaderHeight && this.flexibleHeaderFontSize) {
          this.adjustHeaderFontSize();
        }
        if (!this.noFullHeight) {
          this.initBodyScrollListener();
        }
        if (this.getParentView()) {
          this.getParentView().trigger('modal-shown');
        }
        this.initShortcuts();
      });
      this.once('remove', () => {
        if (this.dialog) {
          this.dialog.close();
        }
        $(this.containerSelector).remove();
      });
      if (this.isCollapsible) {
        this.addActionHandler('collapseModal', () => this.collapse());
      }
      this.on('after:expand', () => this.afterExpand());
    }
    initShortcuts() {
      // Shortcuts to be added even if there's no keys set – to suppress current shortcuts.
      this.shortcutManager.add(this, this.shortcutKeys ?? {}, {
        stack: true
      });
      this.once('remove', () => {
        this.shortcutManager.remove(this);
      });
    }
    setupFinal() {
      this.initShortcuts();
    }

    /**
     * Get a button list for a dialog.
     */
    getDialogButtonList() {
      const buttonListExt = [];
      this.buttonList.forEach(item => {
        let o = {};
        if (typeof item === 'string') {
          o.name = item;
        } else if (typeof item === 'object') {
          o = item;
        } else {
          return;
        }
        if (!o.text) {
          if (o.labelTranslation) {
            o.text = this.getLanguage().translatePath(o.labelTranslation);
          } else if ('label' in o) {
            o.text = this.translate(o.label, 'labels', this.scope);
          }
        }
        if (!o.title && o.titleTranslation) {
          o.title = this.getLanguage().translatePath(o.titleTranslation);
        }
        if (o.iconHtml && !o.html) {
          o.html = o.iconHtml + '<span>' + this.getHelper().escapeString(o.text) + '</span>';
        } else if (o.iconClass && !o.html) {
          if (o.text) {
            o.html = `<span class="${o.iconClass}"></span>` + '<span>' + this.getHelper().escapeString(o.text) + '</span>';
          } else {
            o.html = `<span class="${o.iconClass}"></span>`;
            o.className = 'btn-icon';
          }
        }
        o.onClick = o.onClick ?? ((_d, event) => {
          const handler = o.handler || (o.data || {}).handler;
          _utils.default.handleAction(this, event, event.target, {
            action: o.name,
            handler: handler,
            actionFunction: o.actionFunction
          });
        });
        buttonListExt.push(o);
      });
      return buttonListExt;
    }

    /**
     * Get a dropdown item list for a dialog.
     */
    getDialogDropdownItemList() {
      const dropdownItemListExt = [];
      this.dropdownItemList.forEach(item => {
        let o = {};
        if (typeof item === 'string') {
          o.name = item;
        } else if (typeof item === 'object') {
          o = item;
        } else {
          return;
        }
        if (!o.text) {
          if (o.labelTranslation) {
            o.text = this.getLanguage().translatePath(o.labelTranslation);
          } else if ('label' in o) {
            o.text = this.translate(o.label, 'labels', this.scope);
          }
        }
        o.iconCLass = item.iconClass;
        o.onClick = o.onClick ?? ((_d, e) => {
          // noinspection ES6ConvertLetToConst
          let handler = o.handler || (o.data || {}).handler;
          _utils.default.handleAction(this, e, e.target, {
            action: o.name,
            handler: handler,
            actionFunction: o.actionFunction
          });
        });
        dropdownItemListExt.push(o);
      });
      const dropdownGroups = [];
      dropdownItemListExt.forEach(item => {
        // For bc.
        if (item === false) {
          return;
        }
        const index = (item.groupIndex === undefined ? 9999 : item.groupIndex) + 100;
        if (dropdownGroups[index] === undefined) {
          dropdownGroups[index] = [];
        }
        dropdownGroups[index].push(item);
      });
      const dropdownItemList = [];
      dropdownGroups.forEach(list => {
        list.forEach(it => dropdownItemList.push(it));
        dropdownItemList.push(false);
      });
      return dropdownItemList;
    }
    updateDialog() {
      if (!this.dialog) {
        return;
      }
      this.dialog.setActionItems(this.getDialogButtonList(), this.getDialogDropdownItemList());
    }
    onDialogClose() {
      if (!this.isBeingRendered() && !this.isCollapsed) {
        this.trigger('close');
        this.remove();
      }
      this.shortcutManager.remove(this);
    }
    onBackdropClick() {}

    /**
     * A `cancel` action.
     */
    actionCancel() {
      this.trigger('cancel');
      this.close();
    }

    /**
     * A `close` action.
     */
    actionClose() {
      this.actionCancel();
    }

    /**
     * Close the dialog.
     */
    close() {
      this.dialog.close();
      if (!this.getParentView()) {
        return;
      }
      const key = this.getParentView().getViewKey(this);
      if (key) {
        this.getParentView().clearView(key);
      }
    }

    /**
     * Disable a button.
     *
     * @param name A button name.
     */
    async disableButton(name) {
      let changed = false;
      this.buttonList.forEach(item => {
        if (item.name !== name) {
          return;
        }
        changed ||= !item.disabled;
        item.disabled = true;
      });
      if (!changed) {
        return;
      }
      if (!this.isRendered()) {
        return;
      }
      await this.reRenderFooter();
    }

    /**
     * Enable a button.
     *
     * @param name A button name.
     */
    async enableButton(name) {
      let changed = false;
      this.buttonList.forEach(item => {
        if (item.name !== name) {
          return;
        }
        changed ||= item.disabled;
        item.disabled = false;
      });
      if (!changed) {
        return;
      }
      if (!this.isRendered()) {
        return;
      }
      await this.reRenderFooter();
    }

    /**
     * Add a button.
     *
     * @param o Button definitions.
     * @param [position=false] True prepends, false appends. If a string
     *   then will be added after a button with a corresponding name.
     * @param [doNotReRender=false] Do not re-render.
     */
    addButton(o, position = false, doNotReRender = false) {
      let index = -1;
      this.buttonList.forEach((item, i) => {
        if (item.name === o.name) {
          index = i;
        }
      });
      if (~index) {
        return;
      }
      if (position === true) {
        this.buttonList.unshift(o);
      } else if (typeof position === 'string') {
        index = -1;
        this.buttonList.forEach((item, i) => {
          if (item.name === position) {
            index = i;
          }
        });
        if (~index) {
          this.buttonList.splice(index, 0, o);
        } else {
          this.buttonList.push(o);
        }
      } else {
        this.buttonList.push(o);
      }
      if (!doNotReRender && this.isRendered()) {
        this.reRenderFooter();
      }
    }

    /**
     * Add a dropdown item.
     *
     * @param o Button definitions.
     * @param [toBeginning=false] To prepend.
     * @param [doNotReRender=false] Do not re-render.
     */
    addDropdownItem(o, toBeginning = false, doNotReRender = false) {
      if (!o) {
        // For bc.
        return;
      }
      const name = o.name;
      if (!name) {
        return;
      }
      for (const item of this.dropdownItemList) {
        if (item && item.name === name) {
          return;
        }
      }
      toBeginning ? this.dropdownItemList.unshift(o) : this.dropdownItemList.push(o);
      if (!doNotReRender && this.isRendered()) {
        this.reRenderFooter();
      }
    }
    async reRenderFooter() {
      if (!this.dialog) {
        return;
      }
      if (this.footerReRenderPromise) {
        return this.footerReRenderPromise;
      }
      let resolvePromise;
      const promise = new Promise(resolve => resolvePromise = resolve);
      this.footerReRenderPromise = promise;
      queueMicrotask(() => {
        this.updateDialog();
        this.dialog.reRenderFooter();
        //this.dialog.initButtonEvents();

        this.footerReRenderPromise = null;
        resolvePromise();
      });
      return promise;
    }

    /**
     * Remove a button or a dropdown action item.
     *
     * @param name A name.
     * @param [doNotReRender=false] Do not re-render.
     */
    removeButton(name, doNotReRender = false) {
      let index = -1;
      for (const [i, item] of this.buttonList.entries()) {
        if (item.name === name) {
          index = i;
          break;
        }
      }
      if (~index) {
        this.buttonList.splice(index, 1);
      }
      for (const [i, item] of this.dropdownItemList.entries()) {
        if (item && item.name === name) {
          this.dropdownItemList.splice(i, 1);
          break;
        }
      }
      if (this.isRendered()) {
        $(this.containerElement).find(`.modal-footer [data-name="${name}"]`).remove();
      }
      if (!doNotReRender && this.isRendered()) {
        this.reRender();
      }
    }

    /**
     * @deprecated Use `showActionItem`.
     *
     * @todo Remove in 11.0.
     */
    async showButton(name) {
      for (const item of this.buttonList) {
        if (item.name === name) {
          item.hidden = false;
          break;
        }
      }
      if (!this.isRendered()) {
        return;
      }
      await this.reRenderFooter();
    }

    /**
     * @deprecated Use `hideActionItem`.
     *
     * @todo Remove in 11.0.
     */
    async hideButton(name) {
      for (const item of this.buttonList) {
        if (item.name === name) {
          item.hidden = true;
          break;
        }
      }
      if (!this.isRendered()) {
        return;
      }
      await this.reRenderFooter();
    }

    /**
     * Show an action item (button or dropdown item).
     *
     * @param name A name.
     */
    async showActionItem(name) {
      let changed = false;
      for (const item of this.buttonList) {
        if (item.name === name) {
          changed ||= item.hidden;
          item.hidden = false;
          break;
        }
      }
      for (const item of this.dropdownItemList) {
        if (item && item.name === name) {
          changed ||= item.hidden;
          item.hidden = false;
          break;
        }
      }
      if (!changed) {
        return;
      }
      if (!this.isRendered()) {
        return;
      }
      await this.reRenderFooter();
    }

    /**
     * Update action item.
     *
     * @param name A name.
     * @param item Values to update.     *
     * @since 10.0.0
     */
    async updateActionItem(name, item) {
      const found = [...this.buttonList, ...this.dropdownItemList].find(it => it && it.name === name);
      if (!found) {
        return;
      }
      Object.assign(found, item);
      if (!this.isRendered()) {
        return;
      }
      await this.reRenderFooter();
    }

    /**
     * Hide an action item (button or dropdown item).
     *
     * @param name A name.
     */
    async hideActionItem(name) {
      let changed = false;
      for (const item of this.buttonList) {
        if (item.name === name) {
          changed ||= !item.hidden;
          item.hidden = true;
          break;
        }
      }
      for (const item of this.dropdownItemList) {
        if (item && item.name === name) {
          changed ||= !item.hidden;
          item.hidden = true;
          break;
        }
      }
      if (changed) {
        return;
      }
      if (!this.isRendered()) {
        return;
      }
      await this.reRenderFooter();
    }

    // noinspection JSUnusedGlobalSymbols
    /**
     * Whether an action item exists (hidden, disabled or not).
     *
     * @param name An action item name.
     */
    hasActionItem(name) {
      const hasButton = this.buttonList.findIndex(item => item.name === name) !== -1;
      if (hasButton) {
        return true;
      }
      return this.dropdownItemList.findIndex(item => item && item.name === name) !== -1;
    }

    /**
     * Whether an action item is visible and not disabled.
     *
     * @param name An action item name.
     */
    hasAvailableActionItem(name) {
      const hasButton = this.buttonList.findIndex(item => item.name === name && !item.disabled && !item.hidden) !== -1;
      if (hasButton) {
        return true;
      }
      return this.dropdownItemList.findIndex(item => item && item.name === name && !item.disabled && !item.hidden) !== -1;
    }
    adjustHeaderFontSize(step = 0) {
      step = step || 0;
      if (!step) {
        this.fontSizePercentage = 100;
      }
      if (!this.containerElement) {
        return;
      }
      const $titleText = $(this.containerElement).find('.modal-title > .modal-title-text');
      const containerWidth = $titleText.parent().width();
      let textWidth = 0;
      $titleText.children().each((_i, el) => {
        textWidth += $(el).outerWidth(true);
      });
      if (containerWidth < textWidth) {
        if (step > 5) {
          const $title = $(this.containerElement).find('.modal-title');
          $title.attr('title', $titleText.text());
          $title.addClass('overlapped');
          $titleText.children().each((_i, el) => {
            $(el).removeAttr('title');
          });
          return;
        }
        this.fontSizePercentage -= 4;
        $(this.containerElement).find('.modal-title .font-size-flexible').css('font-size', this.fontSizePercentage + '%');
        this.adjustHeaderFontSize(step + 1);
      }
    }

    /**
     * Collapse.
     */
    async collapse() {
      let data = await this.beforeCollapse();
      if (!this.getParentView()) {
        throw new Error("Can't collapse w/o parent view.");
      }
      this.isCollapsed = true;
      data = data ?? {};
      let title = null;
      if (data.title) {
        title = data.title;
      } else {
        const titleElement = this.containerElement.querySelector('.modal-header .modal-title .modal-title-text');
        if (titleElement) {
          title = titleElement.textContent;
        }
      }
      this.dialog.close();
      let masterView = this;
      while (masterView.getParentView()) {
        masterView = masterView.getParentView();
      }
      this.unchainFromParent();
      const barView = this.modalBarProvider.get();
      if (!barView) {
        return;
      }
      await barView.addModalView(this, {
        title: title ?? null
      });
    }
    unchainFromParent() {
      const key = this.getParentView().getViewKey(this);
      if (!key) {
        return;
      }
      this.getParentView().unchainView(key);
    }

    /**
     * Called before collapse. Can be extended to execute some logic, e.g. save form data.
     */
    beforeCollapse() {
      return new Promise(resolve => resolve(undefined));
    }

    /**
     * Called after expanding.
     *
     * @since 9.1.0
     */
    afterExpand() {}
    initBodyScrollListener() {
      const $body = $(this.containerElement).find('> .dialog > .modal-dialog > .modal-content > .modal-body');
      const $footer = $body.parent().find('> .modal-footer');
      if (!$footer.length) {
        return;
      }
      $body.off('scroll.footer-shadow');
      $body.on('scroll.footer-shadow', () => {
        if ($body.scrollTop()) {
          $footer.addClass('shadowed');
          return;
        }
        $footer.removeClass('shadowed');
      });
    }

    /**
     * @since 9.1.0
     */
    onMaximize() {}

    /**
     * @since 9.1.0
     */
    onMinimize() {}

    /**
     * @internal
     */
    updateContainerSelector() {
      this.setSelector(this.containerSelector);
    }

    /**
     * @internal
     */
    makeNotToRender() {
      this.notToRender = true;
    }
    static #_ = _staticBlock = () => [_init_modalBarProvider, _init_extra_modalBarProvider, _init_shortcutManager, _init_extra_shortcutManager] = _applyDecs(this, [], [[(0, _di.inject)(_modalBarProvider.default), 0, "modalBarProvider"], [(0, _di.inject)(_shortcutManager.default), 0, "shortcutManager"]], 0, void 0, _View).e;
  }
  _staticBlock();
  var _default = _exports.default = ModalView;
});
//# sourceMappingURL=modal.js.map ;