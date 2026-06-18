// 公共 CLI 预览样式 — 终端黑底绿字风格
export const CLI_PREVIEW_STYLE = {
  // 外层容器
  wrapper: {
    background: '#0D1117',
    borderColor: '#30363D',
  } as React.CSSProperties,
  // 标题栏
  header: {
    background: '#161B22',
    borderColor: '#30363D',
    color: '#E6EDF3',
  } as React.CSSProperties,
  // pre 元素
  pre: {
    background: '#0D1117',
    color: '#3FB950',   // GitHub dark green
    fontFamily: '"JetBrains Mono", "Fira Code", "Cascadia Code", Menlo, Monaco, "Courier New", monospace',
    fontSize: '12px',
    lineHeight: '1.6',
    padding: '16px',
    maxHeight: 'calc(100vh - 320px)',
    overflow: 'auto',
    margin: 0,
  } as React.CSSProperties,
  // 标题文字
  title: {
    color: '#E6EDF3',
    fontWeight: 600,
    fontSize: '13px',
  } as React.CSSProperties,
}
