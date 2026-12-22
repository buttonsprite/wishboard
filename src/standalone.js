// Preserve the same arguments and JSON output in the portable and installed forms.
if (Number(process.versions.node.split('.')[0]) < 20) {
  console.error('Wishboard 需要 Node.js 20 或以上版本。')
  process.exitCode = 1
} else if (process.argv[2] === 'report') {
  process.argv.splice(2, 1)
  await import('./report.js')
} else {
  await import('./cli.js')
}
