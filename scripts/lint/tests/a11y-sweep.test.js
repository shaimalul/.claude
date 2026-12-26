const { describe, test } = require('node:test');
const { RuleTester } = require('eslint');
const tseslint = require('typescript-eslint');
const { rules } = require('../plugin');
const { jsxA11y } = require('../a11y');

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});

const tsx = (code, extra = {}) => ({ code, filename: '/app/src/components/A.tsx', ...extra });

tester.run('button-has-type', rules['button-has-type'], {
  valid: [
    tsx('const a = <button type="button" onClick={save}>Save</button>;'),
    tsx('const a = <button type="submit">Send</button>;'),
    tsx('const a = <button type={kind}>Send</button>;'),
    tsx('const a = <button {...props}>Send</button>;'),
    tsx('const a = <Button onClick={save}>Save</Button>;'),
  ],
  invalid: [
    tsx('const a = <button onClick={save}>Save</button>;', { errors: 1 }),
    tsx('const a = <button type="sumbit">Send</button>;', { errors: 1 }),
  ],
});

tester.run('dialog-has-name', rules['dialog-has-name'], {
  valid: [
    tsx('const a = <div role="dialog" aria-modal="true" aria-labelledby="title"><h2 id="title">Edit</h2></div>;'),
    tsx('const a = <dialog aria-label="Edit user" open>x</dialog>;'),
    tsx('const a = <div role="dialog" {...dialogProps}>x</div>;'),
    tsx('const a = <div role="region">x</div>;'),
  ],
  invalid: [
    tsx('const a = <div role="dialog" aria-modal="true"><h2>Edit</h2></div>;', { errors: 1 }),
    tsx('const a = <Panel role="alertdialog">Delete?</Panel>;', { errors: 1 }),
    tsx('const a = <dialog open>x</dialog>;', { errors: 1 }),
  ],
});

tester.run('icon-button-needs-name', rules['icon-button-needs-name'], {
  valid: [
    tsx('const a = <button type="button" aria-label="Close" onClick={close}><CloseIcon aria-hidden="true" /></button>;'),
    tsx('const a = <button type="button"><TrashIcon aria-hidden="true" /> Delete</button>;'),
    tsx('const a = <button type="button">{label}</button>;'),
    tsx('const a = <button type="button" {...rest}><CloseIcon /></button>;'),
    tsx('const a = <button type="button" title="Close"><CloseIcon /></button>;'),
    tsx('const a = <a href="/x"><svg><title>Home</title></svg></a>;'),
    tsx('const a = <button type="button"><Avatar name={name} /></button>;'),
    tsx('const a = <button type="button"><img src={logo} alt="Acme home" /></button>;'),
  ],
  invalid: [
    tsx('const a = <button type="button" onClick={close}><CloseIcon /></button>;', { errors: 1 }),
    tsx('const a = <a href="/settings"><i className="icon-gear" /></a>;', { errors: 1 }),
    tsx('const a = <div role="button" tabIndex={0} onClick={f} onKeyDown={f}><svg /></div>;', { errors: 1 }),
    tsx('const a = <button type="button"><Icon name="trash" /></button>;', { errors: 1 }),
  ],
});

// jsx-a11y rules that misfire on two common shapes are patched in a11y.js
tester.run('anchor-has-content in <Trans>', jsxA11y.rules['anchor-has-content'], {
  valid: [tsx('const a = <Trans i18nKey="terms"><a href="/terms" /></Trans>;')],
  invalid: [tsx('const a = <a href="/terms" />;', { errors: 1 })],
});

tester.run('no-access-key on components', jsxA11y.rules['no-access-key'], {
  valid: [tsx('const a = <KeyActionsDropdown accessKey={key} onAction={act} />;')],
  invalid: [tsx('const a = <button type="button" accessKey="s">Save</button>;', { errors: 1 })],
});

tester.run('invalid-field-links-error', rules['invalid-field-links-error'], {
  valid: [
    tsx('const a = <input id="email" aria-invalid={!!error} aria-describedby="email-error" />;'),
    tsx('const a = <input aria-invalid="true" aria-errormessage="email-error" />;'),
    tsx('const a = <input aria-invalid={!!error} {...field} />;'),
    tsx('const a = <TextField aria-invalid={!!error} />;'),
    tsx('const a = <input id="email" />;'),
  ],
  invalid: [
    tsx('const a = <input id="email" aria-invalid={!!error} />;', { errors: 1 }),
    tsx('const a = <textarea aria-invalid="true" />;', { errors: 1 }),
  ],
});

tester.run('form-submit-prevents-default', rules['form-submit-prevents-default'], {
  valid: [
    tsx('const a = <form onSubmit={e => { e.preventDefault(); save(); }} />;'),
    tsx('const handle = (event: FormEvent) => { event.preventDefault(); save(); };\nconst a = <form onSubmit={handle} />;'),
    tsx('const handle = useCallback((event: FormEvent) => { event.preventDefault(); save(); }, [save]);\nconst a = <form onSubmit={handle} />;'),
    tsx('function handle(event) { event.preventDefault(); }\nconst a = <form onSubmit={handle} />;'),
    tsx('const a = <form onSubmit={handleSubmit(onValid)} />;'),
    tsx('const a = <form onSubmit={formik.handleSubmit} />;'),
    tsx('const A = ({ onSubmit }) => <form onSubmit={onSubmit} />;'),
    tsx('const a = <form onSubmit={event => submit(event)} />;'),
    tsx('const a = <form action="/search" onSubmit={() => track()} />;'),
    tsx('const a = <Form onSubmit={() => save()} />;'),
  ],
  invalid: [
    tsx('const a = <form onSubmit={() => onSave(value)} />;', { errors: 1 }),
    tsx('const handleSubmit = () => { save(); };\nconst a = <form onSubmit={handleSubmit} />;', { errors: 1 }),
    tsx('const handleSubmit = useCallback(() => save(), [save]);\nconst a = <form onSubmit={handleSubmit} />;', { errors: 1 }),
  ],
});

tester.run('no-raw-error-message', rules['no-raw-error-message'], {
  valid: [
    tsx('const a = <p>{t(errorKey(error))}</p>;'),
    tsx('const a = <p>{errors.email?.message}</p>;'),
    tsx('const a = <p>{fieldState.error?.message}</p>;'),
    tsx('const { error } = fieldState;\nconst a = <p>{error?.message}</p>;'),
    tsx('const A = ({ error }: { error: FieldError }) => <p>{error.message}</p>;'),
    tsx('logger.error(error.message);'),
    tsx('const a = <p>{message}</p>;'),
  ],
  invalid: [
    tsx('const a = error && <p>{error.message}</p>;', { errors: 1 }),
    tsx('const a = <span>{err?.message}</span>;', { errors: 1 }),
    tsx('const { error: saveError } = useMutation(save);\nconst a = <Banner>{saveError.message}</Banner>;', { errors: 1 }),
  ],
});
