const sharedControls = new Map([
  ['button', 'Button from @homora/ui/button'],
  ['input', 'Input from @homora/ui/input'],
  ['select', 'FormSelect from @homora/ui/form-select'],
  ['textarea', 'Textarea from @homora/ui/textarea'],
]);

export default {
  meta: { name: 'homora' },
  rules: {
    'shared-controls': {
      meta: { messages: { useSharedControl: 'Use {{component}} for <{{tag}}>.' } },
      create(context) {
        return {
          JSXOpeningElement(node) {
            if (node.name.type !== 'JSXIdentifier') return;
            const tag = node.name.name;
            const component = sharedControls.get(tag);
            if (component) {
              context.report({
                node: node.name,
                messageId: 'useSharedControl',
                data: { component, tag },
              });
            }
          },
        };
      },
    },
  },
};
