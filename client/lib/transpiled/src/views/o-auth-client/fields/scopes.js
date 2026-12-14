define("views/o-auth-client/fields/scopes", ["exports", "views/fields/array"], function (_exports, _array) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _array = _interopRequireDefault(_array);
  function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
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

  class OAuthClientScopesFieldView extends _array.default {
    commonScopes = ['Global', 'Admin'];
    setupOptions() {
      this.params.options = [...this.commonScopes, ...this.getAclScopes()];
    }
    getAclScopes() {
      const scopesDefs = this.getMetadata().get('scopes', []);
      const list = [];
      for (const [scope, defs] of Object.entries(scopesDefs)) {
        if (defs.disabled || !defs.acl || this.commonScopes.includes(scope)) {
          continue;
        }
        list.push(scope);
      }
      list.sort((a, b) => a.localeCompare(b));
      return list;
    }
  }
  _exports.default = OAuthClientScopesFieldView;
});
//# sourceMappingURL=scopes.js.map ;