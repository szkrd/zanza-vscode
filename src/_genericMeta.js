// `additional` means that I override an existing key (or add something unrelated)
// to the plugin, so if you want to avoid these, it's easy to omit them in build.js
module.exports = [
  {
    key: 'alt+backspace',
    command: 'editor.action.deleteLines',
    when: 'textInputFocus && !editorReadonly',
    additional: true,
  },
  {
    key: 'ctrl+alt+\\',
    command: 'workbench.action.editorLayoutSingle',
    additional: true,
  },
  {
    key: 'shift+left',
    command: 'workbench.files.action.collapseExplorerFolders',
    when: 'explorerViewletFocus && explorerViewletVisible && !inputFocus',
    additional: true,
  },
  {
    key: 'ctrl+alt+/',
    when: 'editorTextFocus && !editorReadonly',
    command: 'editor.action.blockComment',
    additional: true,
  },
  {
    key: 'ctrl+alt+left',
    mac: 'ctrl+shift+left',
    command: 'workbench.action.terminal.focusPrevious',
    when: 'terminalFocus && terminalProcessSupported',
    additional: true,
  },
  {
    key: 'ctrl+alt+right',
    mac: 'ctrl+shift+right',
    command: 'workbench.action.terminal.focusNext',
    when: 'terminalFocus && terminalProcessSupported',
    additional: true,
  },
  {
    key: 'alt+insert',
    command: 'explorer.newFile',
    additional: true,
  },
  {
    key: 'shift+alt+insert',
    command: 'explorer.newFolder',
    additional: true,
  },
  {
    key: 'shift+alt+t',
    command: 'editor.emmet.action.wrapWithAbbreviation',
    additional: true,
  },
  {
    key: 'ctrl+shift+j',
    mac: 'cmd+shift+j',
    command: 'editor.action.joinLines',
    when: 'editorTextFocus',
    additional: true,
  },
  {
    key: 'ctrl+k shift+w',
    mac: 'cmd+k shift+w',
    command: 'workbench.action.closeOtherEditors',
    additional: true,
  },
  {
    key: 'ctrl+alt+t',
    command: 'workbench.action.toggleTabsVisibility',
    additional: true,
  },
  {
    key: 'ctrl+alt+up',
    command: 'workbench.action.toggleMaximizedPanel',
    when: 'terminalFocus',
    additional: true,
  },
  {
    key: 'shift+space',
    command: 'editor.action.insertSnippet',
    when: 'editorTextFocus && !editorReadonly',
    additional: true,
  },
  {
    key: 'ctrl+shift+alt+r',
    command: 'typescript.restartTsServer',
    additional: true,
  },
];
