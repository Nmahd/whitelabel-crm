define("views/site/master", ["exports", "view", "jquery", "views/collapsed-modal-bar", "di", "helpers/site/shortcut-manager"], function (_exports, _view, _jquery, _collapsedModalBar, _di, _shortcutManager) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _view = _interopRequireDefault(_view);
  _jquery = _interopRequireDefault(_jquery);
  _collapsedModalBar = _interopRequireDefault(_collapsedModalBar);
  _shortcutManager = _interopRequireDefault(_shortcutManager);
  var _View, _staticBlock;
  let _init_shortcutManager, _init_extra_shortcutManager;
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
  /** @module views/site/master */
  function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
  function _applyDecs(n, o, i, a, c, u) { var s, f, l, p, d, m, h, v = Symbol.metadata || Symbol.for("Symbol.metadata"), g = Object.defineProperty, y = Object.create, b = [y(null), y(null)], w = o.length; function D(e, t, r) { return function (o, i) { t && (i = o, o = n); for (var a = 0; a < e.length; a++) i = e[a].apply(o, r ? [i] : []); return r ? i : o; }; } function j(e, t, r, n) { if ("function" != typeof e && (n || void 0 !== e)) throw new TypeError(t + " must " + (r || "be") + " a function" + (n ? "" : " or undefined")); return e; } function applyDec(e, r, n, o, i, a, c, u, l, p, d) { function m(e) { if (!d(e)) throw new TypeError("Attempted to access private element on non-instance"); } var h = [].concat(r[0]), v = r[3], y = !c, w = 1 === i, E = 3 === i, O = 4 === i, S = 2 === i; function T(t, r, n) { return function (o, i) { return r && (i = o, o = e), n && n(o), z[t].call(o, i); }; } if (!y) { var z = {}, A = [], I = E ? "get" : O || w ? "set" : "value"; if (l ? (p || w ? z = { get: _setFunctionName(function () { return v(this); }, o, "get"), set: function (e) { r[4](this, e); } } : z[I] = v, p || _setFunctionName(z[I], o, S ? "" : I)) : p || (z = Object.getOwnPropertyDescriptor(e, o)), !p && !l) { if ((f = b[+u][o]) && 7 !== (f ^ i)) throw Error("Decorating two elements with the same name (" + z[I].name + ") is not supported yet"); b[+u][o] = i < 3 ? 1 : i; } } for (var P = e, k = h.length - 1; k >= 0; k -= n ? 2 : 1) { var x = j(h[k], "A decorator", "be", !0), F = n ? h[k - 1] : void 0, H = {}, K = { kind: ["field", "accessor", "method", "getter", "setter", "class"][i], name: o, metadata: s, addInitializer: function (e, t) { if (e.v) throw new TypeError("attempted to call addInitializer after decoration was finished"); j(t, "An initializer", "be", !0), a.push(t); }.bind(null, H) }; if (y) f = x.call(F, P, K), H.v = 1, j(f, "class decorators", "return") && (P = f);else if (K.static = u, K.private = l, f = K.access = { has: l ? d.bind() : function (e) { return o in e; } }, O || (f.get = l ? S ? function (e) { return m(e), z.value; } : T("get", 0, m) : function (e) { return e[o]; }), S || E || (f.set = l ? T("set", 0, m) : function (e, t) { e[o] = t; }), P = x.call(F, w ? { get: z.get, set: z.set } : z[I], K), H.v = 1, w) { if ("object" == typeof P && P) (f = j(P.get, "accessor.get")) && (z.get = f), (f = j(P.set, "accessor.set")) && (z.set = f), (f = j(P.init, "accessor.init")) && A.unshift(f);else if (void 0 !== P) throw new TypeError("accessor decorators must return an object with get, set, or init properties or undefined"); } else j(P, (p ? "field" : "method") + " decorators", "return") && (p ? A.unshift(P) : z[I] = P); } return i < 2 && c.push(D(A, u, 1), D(a, u, 0)), p || y || (l ? w ? c.splice(-1, 0, T("get", u), T("set", u)) : c.push(S ? z[I] : j.call.bind(z[I])) : g(e, o, z)), P; } function E(e) { return g(e, v, { configurable: !0, enumerable: !0, value: s }); } return void 0 !== u && (s = u[v]), s = y(null == s ? null : s), d = [], m = function (e) { e && d.push(D(e)); }, h = function (t, o) { for (var a = 0; a < i.length; a++) { var u = i[a], s = u[1], f = 7 & s; if ((8 & s) == t && !f == o) { var m = u[2], h = !!u[3], v = 16 & s; applyDec(t ? n : n.prototype, u, v, h ? "#" + m : _toPropertyKey(m), f, f < 2 ? [] : t ? p = p || [] : l = l || [], d, !!t, h, o, t && h ? function (t) { return _checkInRHS(t) === n; } : c); } } }, h(8, 0), h(0, 0), h(8, 1), h(0, 1), m(l), m(p), f = d, w || E(n), { e: f, get c() { var e = []; return w && [E(n = applyDec(n, [o], a, n.name, 5, e)), D(e, 1)]; } }; }
  function _toPropertyKey(r) { var o = _toPrimitive(r, "string"); return "symbol" == typeof o ? o : o + ""; }
  function _toPrimitive(t, e) { if ("object" != typeof t || !t) return t; var r; if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) { var i = r.call(t, e || "default"); if ("object" != typeof i) return i; throw new TypeError("@@toPrimitive must return a primitive value."); } return ("string" === e ? String : Number)(t); }
  function _setFunctionName(e, t, n) { "symbol" == typeof t && (t = void 0 !== (t = t.description) ? "[" + t + "]" : ""); try { Object.defineProperty(e, "name", { configurable: !0, value: n ? n + " " + t : t }); } catch (e) {} return e; }
  function _checkInRHS(e) { if (Object(e) !== e) throw TypeError("right-hand side of 'in' should be an object, got " + (null !== e ? typeof e : "null")); return e; }
  class MasterSiteView extends (_View = _view.default) {
    constructor(...args) {
      super(...args);
      _init_extra_shortcutManager(this);
    }
    template = 'site/master';
    views = {
      header: {
        id: 'header',
        view: 'views/site/header'
      },
      main: {
        id: 'main',
        view: false
      },
      footer: {
        fullSelector: 'body > footer',
        view: 'views/site/footer'
      }
    };

    /**
     * @type {string}
     */
    currentViewKey;

    /**
     * @type {string}
     */
    currentName;

    /**
     * @internal
     * @type {CollapsedModalBarView}
     */
    collapsedModalBarView;

    /**
     * Injected to be loaded early.
     *
     * @private
     * @type {ShortcutManager}
     */
    shortcutManager = _init_shortcutManager(this);
    showLoadingNotification() {
      Espo.Ui.notifyWait();
    }
    hideLoadingNotification() {
      Espo.Ui.notify(false);
    }
    setup() {
      (0, _jquery.default)(window).on('resize.' + this.cid, () => {
        this.adjustContent();
      });
      this.collapsedModalBarView = new _collapsedModalBar.default();
      this.assignView('collapsedModalBar', this.collapsedModalBarView, '> .collapsed-modal-bar');
    }

    /**
     * @return {Bull.View|null}
     */
    getMainView() {
      return this.getView('main');
    }
    onRemove() {
      (0, _jquery.default)(window).off('resize.' + this.cid);
    }
    afterRender() {
      /** @type {Object.<string, Record>} */
      const params = this.getThemeManager().getParam('params');
      const body = document.body;
      for (const param of Object.keys(params)) {
        body.dataset[param] = this.getThemeManager().getParam(param);
      }
      body.dataset.direction = this.getThemeManager().getDirection();
      body.dataset.isDark = this.getThemeManager().getParam('isDark') ?? false;
      body.dataset.themeName = this.getThemeManager().getName();
      const footerView = this.getView('footer');
      if (footerView) {
        const html = footerView.$el.html() || '';
        if ((html.match(/espocrm/gi) || []).length < 2) {
          const text = 'PHAgY2xhc3M9ImNyZWRpdCBzbWFsbCI+JmNvcHk7IDxhIGhyZWY9Imh0dHA6Ly93d3cuZXNwb2Nyb' + 'S5jb20iPkVzcG9DUk08L2E+PC9wPg==';
          let decText;
          if (typeof window.atob === "function") {
            decText = window.atob(text);
          } else if (typeof atob === "function") {
            decText = atob(text);
          }
          if (decText) {
            footerView.$el.html(decText);
          }
        }
      }
      this.$content = this.$el.find('> #content');
      this.adjustContent();
      const extensions = this.getHelper().getAppParam('extensions') || [];
      if (this.getConfig().get('maintenanceMode')) {
        this.createView('dialog', 'views/modal', {
          templateContent: '<div class="text-danger">{{complexText viewObject.options.message}}</div>',
          headerText: this.translate('maintenanceMode', 'fields', 'Settings'),
          backdrop: true,
          message: this.translate('maintenanceMode', 'messages'),
          buttonList: [{
            name: 'close',
            label: this.translate('Close')
          }]
        }, view => {
          view.render();
        });
      } else if (this.getHelper().getAppParam('auth2FARequired')) {
        this.createView('dialog', 'views/modals/auth2fa-required', {}, view => {
          view.render();
        });
      } else if (extensions.length !== 0) {
        this.processExtensions(extensions);
      }
    }
    adjustContent() {
      if (!this.isRendered()) {
        return;
      }
      if (window.innerWidth < this.getThemeManager().getParam('screenWidthXs')) {
        this.isSmallScreen = true;
        let height = window.innerHeight - this.$content.get(0).getBoundingClientRect().top;
        const $navbarCollapse = (0, _jquery.default)('#navbar .navbar-body');
        if ($navbarCollapse.hasClass('in') || $navbarCollapse.hasClass('collapsing')) {
          height += $navbarCollapse.height();
        }
        const footerHeight = (0, _jquery.default)('#footer').height() || 26;
        height -= footerHeight;
        if (height <= 0) {
          this.$content.css('minHeight', '');
          return;
        }
        this.$content.css('minHeight', height + 'px');
        return;
      }
      if (this.isSmallScreen) {
        this.$content.css('minHeight', '');
      }
      this.isSmallScreen = false;
    }

    /**
     * @param {{
     *     name: string,
     *     licenseStatus: string,
     *     licenseStatusMessage:? string,
     *     notify: boolean,
     * }[]} list
     */
    processExtensions(list) {
      const messageList = [];
      list.forEach(item => {
        if (!item.notify) {
          return;
        }
        const message = item.licenseStatusMessage ?? 'extensionLicense' + Espo.Utils.upperCaseFirst(Espo.Utils.hyphenToCamelCase(item.licenseStatus.toLowerCase()));
        messageList.push(this.translate(message, 'messages').replace('{name}', item.name));
      });
      if (!messageList.length) {
        return;
      }
      let message = messageList.join('\n\n');
      message = this.getHelper().transformMarkdownText(message);
      const dialog = new Espo.Ui.Dialog({
        backdrop: 'static',
        buttonList: [{
          name: 'close',
          text: this.translate('Close'),
          className: 'btn-s-wide',
          onClick: () => dialog.close()
        }],
        className: 'dialog-confirm text-danger',
        body: message.toString()
      });
      dialog.show();
    }
    static #_ = _staticBlock = () => [_init_shortcutManager, _init_extra_shortcutManager] = _applyDecs(this, [], [[(0, _di.inject)(_shortcutManager.default), 0, "shortcutManager"]], 0, void 0, _View).e;
  }
  _staticBlock();
  var _default = _exports.default = MasterSiteView;
});
//# sourceMappingURL=master.js.map ;