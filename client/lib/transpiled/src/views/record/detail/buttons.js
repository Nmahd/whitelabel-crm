define("views/record/detail/buttons", ["exports", "view", "components/controls", "bullbone"], function (_exports, _view, _controls, _bullbone) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _view = _interopRequireDefault(_view);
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

  class DetailRecordButtonsView extends _view.default {
    useVirtualDom = true;
    content() {
      const data = this.data();
      const buttons = [];
      data.buttonList.forEach(it => {
        let className = this.options.actionClassName;
        if (it.iconClass && !(it.label || it.labelTranslation || it.text || it.html)) {
          className += ' btn-icon';
        } else {
          className += ' btn-xs-wide';
        }
        buttons.push(new _controls.ButtonComponent({
          name: it.name,
          action: it.name,
          scope: this.options.entityType,
          label: it.label,
          labelTranslation: it.labelTranslation,
          style: it.style,
          title: it.title,
          titleTranslation: it.titleTranslation,
          text: it.text,
          className: className,
          hidden: it.hidden,
          disabled: it.disabled || data.allDisabled,
          iconClass: it.iconClass,
          html: it.html
        }).node());
      });
      const elements = [...buttons];
      if (data.dropdownItemList.length) {
        const icon = (0, _bullbone.h)('span', {
          class: {
            'fas': true,
            'fa-ellipsis-h': true
          }
        });
        elements.push((0, _bullbone.h)('button', {
          key: '_dropdown-button',
          attrs: {
            type: 'button'
          },
          class: {
            'btn': true,
            'btn-default': true,
            'dropdown-toggle': true,
            'dropdown-item-list-button': true
          },
          dataset: {
            toggle: 'dropdown'
          }
        }, icon));
        const dropdownItems = [];
        data.dropdownItemList.forEach(it => {
          if (it === false) {
            dropdownItems.push((0, _bullbone.h)('li', {
              class: {
                'divider': true
              }
            }));
            return;
          }
          dropdownItems.push(new _controls.DropdownItemComponent({
            name: it.name,
            action: it.name,
            scope: this.options.entityType,
            label: it.label,
            labelTranslation: it.labelTranslation,
            title: it.title,
            titleTranslation: it.titleTranslation,
            text: it.text,
            className: data.actionClassName,
            hidden: it.hidden,
            disabled: it.disabled || data.allDisabled,
            html: it.html,
            iconClass: it.iconClass
          }).node());
        });
        elements.push((0, _bullbone.h)('ul', {
          class: {
            'dropdown-menu': true,
            'pull-left': true
          }
        }, dropdownItems));
      }
      return (0, _bullbone.fragment)(elements);
    }
    data() {
      const data = this.options.dataProvider();
      const dropdownEmpty = data.dropdownItemList.filter(it => it && !it.hidden).length === 0;
      const dropdownItemList = data.dropdownItemList.filter(it => it === false || !it.hidden).filter((it, i, list) => {
        if (it === false && (i === 0 || i === list.length - 1)) {
          return false;
        }
        if (it === false && list[i - 1] === false) {
          return false;
        }
        return true;
      });
      return {
        buttonList: data.buttonList.filter(it => !it.hidden),
        dropdownItemList: dropdownItemList,
        entityType: this.options.entityType,
        actionClassName: this.options.actionClassName,
        dropdownEmpty: dropdownEmpty,
        allDisabled: data.allDisabled
      };
    }
  }
  _exports.default = DetailRecordButtonsView;
});
//# sourceMappingURL=buttons.js.map ;