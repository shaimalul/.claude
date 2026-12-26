/**
 * An exported component's props type is named <Component>Props
 * (UserCard -> UserCardProps), or plain `Props` for a file-local type, so a
 * reader finds it by the component's name. Only a type the file declares is
 * checked: a shared props type imported from elsewhere keeps its name.
 */

const { functionName, isComponent } = require('../react-ast');
const { isFunction } = require('../ast');

const typeName = annotation => (annotation?.type === 'TSTypeReference' ? (annotation.typeName.name ?? annotation.typeName.right?.name) : null);

/** The props type name of a component: its first parameter's type, or the `FC<X>` on its variable */
function propsTypeName(fn) {
  const fromParam = typeName(fn.params[0]?.typeAnnotation?.typeAnnotation);
  if (fromParam) return { name: fromParam, node: fn.params[0].typeAnnotation };
  const holder = fn.parent?.type === 'VariableDeclarator' ? fn.parent.id.typeAnnotation?.typeAnnotation : null;
  const isFc = holder?.type === 'TSTypeReference' && /^(?:React\.)?(?:FC|FunctionComponent|VFC)$/.test(holder.typeName.name ?? `${holder.typeName.left?.name}.${holder.typeName.right?.name}`);
  const argument = isFc ? (holder.typeArguments ?? holder.typeParameters)?.params[0] : null;
  return typeName(argument) ? { name: typeName(argument), node: argument } : null;
}

function exportedFunctions(program) {
  return program.body.filter(statement => statement.type === 'ExportNamedDeclaration' && statement.declaration).flatMap(({ declaration }) => {
    if (declaration.type === 'FunctionDeclaration') return [declaration];
    if (declaration.type !== 'VariableDeclaration') return [];
    return declaration.declarations.map(item => item.init).filter(isFunction);
  });
}

/** Type and interface names this file declares; a shared type from elsewhere keeps its name */
function localTypes(program) {
  const declarations = program.body.map(statement => (statement.type.startsWith('Export') ? statement.declaration : statement));
  return new Set(declarations.filter(item => /^TS(?:TypeAlias|Interface)Declaration$/.test(item?.type ?? '')).map(item => item.id.name));
}

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Exported component props types are named <Component>Props' },
    messages: { name: "Props type '{{name}}' does not match the component. Name it '{{suggested}}' (or 'Props' for a type local to this file)." },
    schema: [],
  },
  create(context) {
    return {
      Program(program) {
        const local = localTypes(program);
        for (const fn of exportedFunctions(program).filter(item => isComponent(context, item))) {
          const props = propsTypeName(fn);
          const suggested = `${functionName(fn)}Props`;
          const misnamed = props && local.has(props.name) && ![suggested, 'Props'].includes(props.name);
          if (misnamed) context.report({ node: props.node, messageId: 'name', data: { name: props.name, suggested } });
        }
      },
    };
  },
};
