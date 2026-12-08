export const QueryBuilderStub = {
  name: "QueryBuilder",
  props: {
    modelValue: { type: Object, required: true },
    config: { type: Object, required: true },
  },
  emits: ["update:modelValue"],
  methods: {
    updateCurrentOperator(operatorIdentifier) {
      this.$emit("update:modelValue", {
        ...this.modelValue,
        operatorIdentifier,
      });
    },
    updateGroupOperator(index, operatorIdentifier) {
      const children = this.modelValue.children.map((child, childIndex) =>
        childIndex === index ? { ...child, operatorIdentifier } : child,
      );
      this.$emit("update:modelValue", { ...this.modelValue, children });
    },
  },
  template: `<div data-test="query-builder">
    <slot name="groupOperator" :depth="0" :currentOperator="modelValue.operatorIdentifier" :operators="config.operators" :updateCurrentOperator="updateCurrentOperator" />
    <template v-for="(group, index) in modelValue.children" :key="index">
      <slot
        v-if="group.children"
        name="groupOperator"
        :depth="1"
        :currentOperator="group.operatorIdentifier"
        :operators="config.operators"
        :updateCurrentOperator="operator => updateGroupOperator(index, operator)"
      />
    </template>
    <slot name="groupControl" :group="modelValue" />
  </div>`,
};
